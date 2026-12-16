import os
os.environ.setdefault("DB_URL", "sqlite://")

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, get_db
from app.main import app, require_admin

engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def setup_function():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    app.dependency_overrides.clear()


def teardown_function():
    app.dependency_overrides.clear()


def override_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


def admin():
    return {"id": 1}


def client():
    app.dependency_overrides[get_db] = override_db
    return TestClient(app)


def test_health_readiness_fails_when_database_is_unavailable(monkeypatch):
    def unavailable():
        raise OSError("database unavailable")

    monkeypatch.setattr("app.main.engine.connect", unavailable)
    c = client()
    assert c.get("/health/live").status_code == 200
    assert c.get("/health/ready").status_code == 503
    assert c.get("/health").status_code == 503


def test_health_readiness_passes_with_current_people_schema(monkeypatch):
    monkeypatch.setattr("app.main.engine.connect", engine.connect)
    response = client().get("/health/ready")
    assert response.status_code == 200
    assert response.json()["schema"] == "ok"


def test_health_readiness_detects_missing_people_migration(monkeypatch):
    monkeypatch.setattr("app.main.engine.connect", engine.connect)
    with engine.begin() as connection:
        connection.exec_driver_sql("ALTER TABLE mentors DROP COLUMN mentor_track")

    response = client().get("/health/ready")
    assert response.status_code == 503
    assert response.json()["detail"]["dependency"] == "schema"
    assert "mentor_track" in response.json()["detail"]["missing_columns"]["mentors"]


def test_admin_profile_api_requires_authentication():
    assert client().get("/admin/mentors").status_code == 401


def test_create_and_publish_mentor_profile_with_image():
    app.dependency_overrides[require_admin] = admin
    c = client()
    payload = {
        "first_name": "Test", "last_name": "Mentor", "field": "physics",
        "bio": "Profile biography", "achievements": "Verified award",
        "image_url": "https://example.com/mentor.jpg", "medals": "Gold",
        "education": "University", "specialties": "Mechanics",
        "experience": "Olympiad mentoring", "is_public": True,
    }
    response = c.post("/admin/mentors", json=payload)
    assert response.status_code == 201
    public = c.get("/mentors?field=physics").json()
    assert len(public) == 1
    assert public[0]["image_url"] == payload["image_url"]
    assert public[0]["medals"] == "Gold"


def test_mentor_advisory_track_is_stored_and_filterable():
    app.dependency_overrides[require_admin] = admin
    c = client()
    profiles = [
        {"first_name": "Entrance", "last_name": "Advisor", "field": "physics", "mentor_track": "entrance_exam"},
        {"first_name": "Physics", "last_name": "Advisor", "field": "physics", "mentor_track": "physics_olympiad"},
        {"first_name": "Computer", "last_name": "Advisor", "field": "computer", "mentor_track": "computer_olympiad"},
    ]

    for payload in profiles:
        response = c.post("/admin/mentors", json=payload)
        assert response.status_code == 201
        assert response.json()["mentor_track"] == payload["mentor_track"]

    assert len(c.get("/mentors").json()) == 3
    assert len(c.get("/mentors?mentor_track=entrance_exam").json()) == 1
    assert c.get("/mentors?mentor_track=entrance_exam").json()[0]["first_name"] == "Entrance"
    assert len(c.get("/mentors?mentor_track=physics_olympiad").json()) == 1
    assert len(c.get("/mentors?mentor_track=computer_olympiad").json()) == 1


def test_reject_unknown_mentor_advisory_track():
    app.dependency_overrides[require_admin] = admin
    c = client()
    payload = {
        "first_name": "Test",
        "last_name": "Mentor",
        "field": "physics",
        "mentor_track": "unclassified",
    }
    assert c.post("/admin/mentors", json=payload).status_code == 422


def test_reject_insecure_profile_image_url():
    app.dependency_overrides[require_admin] = admin
    payload = {"first_name": "Test", "last_name": "Mentor", "field": "computer", "image_url": "http://example.com/a.jpg"}
    assert client().post("/admin/mentors", json=payload).status_code == 422



def test_admin_can_manage_tutors_and_public_profile_status():
    app.dependency_overrides[require_admin] = admin
    c = client()
    payload = {
        "first_name": "Test", "last_name": "Tutor", "field": "computer",
        "bio": "Algorithms", "specialties": "Dynamic programming",
        "status": "inactive", "is_public": True,
    }
    created = c.post("/admin/tutors", json=payload)
    assert created.status_code == 201
    assert c.get("/admin/tutors").json()[0]["specialties"] == "Dynamic programming"
    assert c.get("/tutors").json() == []
    payload["status"] = "active"
    updated = c.put("/admin/tutors/" + str(created.json()["id"]), json=payload)
    assert updated.status_code == 200
    assert len(c.get("/tutors").json()) == 1
    assert c.delete("/admin/tutors/" + str(created.json()["id"])).status_code == 200
