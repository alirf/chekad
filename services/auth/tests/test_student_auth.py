import bcrypt
import re

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app import main as auth_main
from app.config import settings
from app.db import SessionLocal
from app.main import app
from app.models import MentorUser, StudentUser, StudentVerificationCode, TeacherUser
from app.security import MENTOR_COOKIE_NAME, STUDENT_COOKIE_NAME, TEACHER_COOKIE_NAME


SMS_OUTBOX: list[tuple[str, str]] = []


@pytest.fixture(autouse=True)
def capture_verification_sms(monkeypatch):
    SMS_OUTBOX.clear()
    monkeypatch.setattr(
        auth_main,
        "send_sms",
        lambda phone, message: SMS_OUTBOX.append((phone, message)),
    )


def verification_code(index: int) -> str:
    match = re.search(r"\b(\d{6})\b", SMS_OUTBOX[index][1])
    assert match is not None, "test SMS must contain a six-digit verification code"
    return match.group(1)


def confirm_student_code(client, purpose: str, message_index: int):
    return client.post(
        "/student/verification/confirm",
        json={"purpose": purpose, "code": verification_code(message_index)},
        headers={"Origin": settings.public_site_origin},
    )


def confirm_both_verifications(client):
    phone = confirm_student_code(client, "student_phone", 0)
    guardian = confirm_student_code(client, "guardian_consent", 1)
    assert phone.status_code == 200
    assert guardian.status_code == 200
    assert guardian.json()["fully_verified"] is True


def register_payload(**overrides):
    payload = {
        "first_name": "آرمان",
        "last_name": "محمدی",
        "phone": "۰۹۱۲۳۴۵۶۷۸۹",
        "guardian_phone": "09121112233",
        "grade": "دهم",
        "field": "physics",
        "password": "SecurePass!234",
        "guardian_consent": True,
        "privacy_accepted": True,
    }
    payload.update(overrides)
    return payload


def test_registration_normalizes_phone_hashes_password_and_sets_student_cookie():
    with TestClient(app) as client:
        response = client.post("/student/register", json=register_payload())

        assert response.status_code == 201
        assert response.json()["student"]["phone"] == "09123456789"
        assert response.json()["student"]["phone_verified"] is False
        assert response.json()["student"]["guardian_consent"] is False
        assert STUDENT_COOKIE_NAME in response.cookies
        assert len(SMS_OUTBOX) == 2
        assert SMS_OUTBOX[0][0] == "09123456789"
        assert SMS_OUTBOX[1][0] == "09121112233"

        with SessionLocal() as db:
            student = db.query(StudentUser).filter_by(phone="09123456789").one()
            challenges = db.query(StudentVerificationCode).filter_by(student_id=student.id).all()
            assert len(challenges) == 2
            stored_hashes = {challenge.purpose: challenge.code_hash for challenge in challenges}
            assert stored_hashes["student_phone"] == auth_main._verification_code_hash(
                student.id, "student_phone", verification_code(0)
            )
            assert stored_hashes["guardian_consent"] == auth_main._verification_code_hash(
                student.id, "guardian_consent", verification_code(1)
            )
            assert student.password_hash != "SecurePass!234"
            assert student.guardian_consent is False
            assert student.guardian_consent_at is None
            assert student.phone_verified is False
            assert student.privacy_accepted_at is not None


def test_registration_rejects_missing_guardian_consent():
    with TestClient(app) as client:
        response = client.post(
            "/student/register",
            json=register_payload(guardian_consent=False),
        )

    assert response.status_code == 422


def test_duplicate_student_phone_is_rejected():
    with TestClient(app) as client:
        first = client.post("/student/register", json=register_payload())
        second = client.post(
            "/student/register",
            json=register_payload(guardian_phone="09129998877"),
        )

    assert first.status_code == 201
    assert second.status_code == 409


def test_student_login_profile_services_logout_and_admin_separation():
    with TestClient(app) as client:
        registered = client.post("/student/register", json=register_payload())
        assert registered.status_code == 201

        client.post("/student/logout")
        wrong_password = client.post(
            "/student/login",
            json={"phone": "09123456789", "password": "WrongPassword!"},
        )
        assert wrong_password.status_code == 401

        login = client.post(
            "/student/login",
            json={"phone": "۰۹۱۲۳۴۵۶۷۸۹", "password": "SecurePass!234"},
        )
        assert login.status_code == 200
        confirm_both_verifications(client)

        me = client.get("/student/me")
        assert me.status_code == 200
        assert me.json()["first_name"] == "آرمان"
        assert me.json()["guardian_phone"] == "09121112233"

        services = client.get("/student/services")
        assert services.status_code == 200
        assert {item["key"] for item in services.json()} == {
            "mentorship", "tutoring", "exams", "articles"
        }

        # A student cookie must never authenticate the admin endpoint.
        admin_me = client.get("/me")
        assert admin_me.status_code == 401

        logout = client.post("/student/logout")
        assert logout.status_code == 200
        assert client.get("/student/me").status_code == 401


def test_student_services_require_phone_and_guardian_verification():
    with TestClient(app) as client:
        registered = client.post("/student/register", json=register_payload())
        assert registered.status_code == 201
        assert client.get("/student/services").status_code == 403

        phone = confirm_student_code(client, "student_phone", 0)
        assert phone.status_code == 200
        assert phone.json()["student"]["phone_verified"] is True
        assert phone.json()["student"]["guardian_consent"] is False
        assert client.get("/student/services").status_code == 403

        guardian = confirm_student_code(client, "guardian_consent", 1)
        assert guardian.status_code == 200
        assert guardian.json()["fully_verified"] is True
        assert client.get("/student/services").status_code == 200


def test_verification_code_cannot_be_reused():
    with TestClient(app) as client:
        assert client.post("/student/register", json=register_payload()).status_code == 201
        first = confirm_student_code(client, "student_phone", 0)
        second = confirm_student_code(client, "student_phone", 0)
        assert first.status_code == 200
        assert second.status_code == 409


def test_verification_code_locks_after_five_incorrect_attempts():
    with TestClient(app) as client:
        registered = client.post("/student/register", json=register_payload())
        assert registered.status_code == 201

        headers = {"Origin": settings.public_site_origin}
        for attempt in range(5):
            response = client.post(
                "/student/verification/confirm",
                json={"purpose": "student_phone", "code": "000000"},
                headers=headers,
            )
            assert response.status_code == (429 if attempt == 4 else 422)

        locked = client.post(
            "/student/verification/confirm",
            json={"purpose": "student_phone", "code": verification_code(0)},
            headers=headers,
        )
        assert locked.status_code == 429


def test_registration_requires_a_separate_guardian_phone():
    with TestClient(app) as client:
        response = client.post(
            "/student/register",
            json=register_payload(guardian_phone="۰۹۱۲۳۴۵۶۷۸۹"),
        )
    assert response.status_code == 422


def test_registration_can_be_disabled_by_configuration(monkeypatch):
    monkeypatch.setattr(settings, "student_registration_enabled", False)
    with TestClient(app) as client:
        response = client.post("/student/register", json=register_payload())

    assert response.status_code == 503



def test_mentor_login_has_separate_cookie_audience_and_profile_identity():
    password = "MentorStrong!234"
    with SessionLocal() as db:
        mentor = MentorUser(
            mentor_profile_id=73,
            phone="09125554433",
            display_name="منتور آزمایشی",
            password_hash=bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8"),
            is_active=True,
        )
        db.add(mentor)
        db.commit()

    with TestClient(app) as client:
        wrong = client.post(
            "/mentor/login",
            json={"phone": "09125554433", "password": "WrongPassword!"},
        )
        assert wrong.status_code == 401

        login = client.post(
            "/mentor/login",
            json={"phone": "۰۹۱۲۵۵۵۴۴۳۳", "password": password},
        )
        assert login.status_code == 200
        assert MENTOR_COOKIE_NAME in login.cookies
        assert login.json()["mentor"]["mentor_profile_id"] == 73

        profile = client.get("/mentor/me")
        assert profile.status_code == 200
        assert profile.json()["display_name"] == "منتور آزمایشی"
        assert profile.json()["mentor_profile_id"] == 73

        # A mentor session is not an administrator or a student session.
        assert client.get("/me").status_code == 401
        assert client.get("/student/me").status_code == 401

        logout = client.post("/mentor/logout")
        assert logout.status_code == 200
        assert client.get("/mentor/me").status_code == 401


def test_inactive_mentor_cannot_authenticate():
    password = "MentorStrong!234"
    with SessionLocal() as db:
        db.add(MentorUser(
            mentor_profile_id=74,
            phone="09125554434",
            display_name="منتور غیرفعال",
            password_hash=bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8"),
            is_active=False,
        ))
        db.commit()

    with TestClient(app) as client:
        response = client.post(
            "/mentor/login",
            json={"phone": "09125554434", "password": password},
        )
        assert response.status_code == 401



def test_teacher_login_has_separate_cookie_and_cannot_use_mentor_or_student_sessions():
    password = "TeacherStrong!234"
    with SessionLocal() as db:
        db.add(TeacherUser(
            tutor_profile_id=91,
            phone="09127776655",
            display_name="مدرس آزمایشی",
            password_hash=bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8"),
            is_active=True,
        ))
        db.commit()

    with TestClient(app) as client:
        wrong = client.post(
            "/teacher/login",
            json={"phone": "09127776655", "password": "WrongPassword!"},
        )
        assert wrong.status_code == 401

        login = client.post(
            "/teacher/login",
            json={"phone": "۰۹۱۲۷۷۷۶۶۵۵", "password": password},
        )
        assert login.status_code == 200
        assert TEACHER_COOKIE_NAME in login.cookies
        assert login.json()["teacher"]["tutor_profile_id"] == 91

        profile = client.get("/teacher/me")
        assert profile.status_code == 200
        assert profile.json()["display_name"] == "مدرس آزمایشی"
        assert profile.json()["tutor_profile_id"] == 91

        assert client.get("/me").status_code == 401
        assert client.get("/student/me").status_code == 401
        assert client.get("/mentor/me").status_code == 401

        logout = client.post("/teacher/logout")
        assert logout.status_code == 200
        assert client.get("/teacher/me").status_code == 401


def test_inactive_teacher_cannot_authenticate():
    password = "TeacherStrong!234"
    with SessionLocal() as db:
        db.add(TeacherUser(
            tutor_profile_id=92,
            phone="09127776656",
            display_name="مدرس غیرفعال",
            password_hash=bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8"),
            is_active=False,
        ))
        db.commit()

    with TestClient(app) as client:
        response = client.post(
            "/teacher/login",
            json={"phone": "09127776656", "password": password},
        )
        assert response.status_code == 401

def test_authentication_api_responses_are_not_cacheable_or_indexable():
    with TestClient(app) as client:
        responses = [client.get("/me"), client.get("/student/me"), client.get("/mentor/me"), client.get("/teacher/me")]

    for response in responses:
        assert response.status_code == 401
        assert response.headers["cache-control"] == "private, no-store, max-age=0"
        assert response.headers["pragma"] == "no-cache"
        assert response.headers["x-robots-tag"] == "noindex, nofollow, noarchive"
