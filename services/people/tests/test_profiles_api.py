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
        "mentor_track": "physics_olympiad", "bio": "Profile biography",
        "achievements": "Verified award", "image_url": "https://example.com/mentor.jpg",
        "medals": "Gold", "education": "University", "specialties": "Mechanics",
        "experience": "Olympiad mentoring", "is_public": True,
    }
    response = c.post("/admin/mentors", json=payload)
    assert response.status_code == 201
    assert response.json()["mentor_tracks"] == ["physics_olympiad"]
    public = c.get("/mentors?field=physics").json()
    assert len(public) == 1
    assert public[0]["image_url"] == payload["image_url"]
    assert public[0]["medals"] == "Gold"


def test_mentor_can_belong_to_multiple_tracks_and_is_filterable_by_each():
    app.dependency_overrides[require_admin] = admin
    c = client()
    payload = {
        "first_name": "Multi", "last_name": "Advisor", "field": None,
        "mentor_tracks": ["entrance_exam", "physics_olympiad"],
    }
    created = c.post("/admin/mentors", json=payload)
    assert created.status_code == 201
    assert created.json()["field"] is None
    assert created.json()["mentor_tracks"] == ["entrance_exam", "physics_olympiad"]
    assert created.json()["mentor_track"] == "entrance_exam"
    assert len(c.get("/mentors?mentor_track=entrance_exam").json()) == 1
    assert len(c.get("/mentors?mentor_tracks=physics_olympiad").json()) == 1


def test_entrance_exam_mentor_does_not_require_an_academic_field():
    app.dependency_overrides[require_admin] = admin
    c = client()
    response = c.post(
        "/admin/mentors",
        json={"first_name": "Entrance", "last_name": "Advisor", "mentor_tracks": ["entrance_exam"]},
    )
    assert response.status_code == 201
    assert response.json()["field"] is None


def test_legacy_scalar_track_is_migrated_into_track_relationship():
    app.dependency_overrides[require_admin] = admin
    c = client()
    response = c.post(
        "/admin/mentors",
        json={
            "first_name": "Legacy", "last_name": "Client", "field": "computer",
            "mentor_track": "computer_olympiad",
        },
    )
    assert response.status_code == 201
    assert response.json()["mentor_tracks"] == ["computer_olympiad"]


def test_reject_unknown_mentor_advisory_track():
    app.dependency_overrides[require_admin] = admin
    c = client()
    payload = {
        "first_name": "Test", "last_name": "Mentor", "field": "physics",
        "mentor_tracks": ["unclassified"],
    }
    assert c.post("/admin/mentors", json=payload).status_code == 422
    assert c.get("/mentors?mentor_tracks=unclassified").status_code == 422


def test_reject_duplicate_mentor_tracks():
    app.dependency_overrides[require_admin] = admin
    payload = {
        "first_name": "Test", "last_name": "Mentor", "mentor_tracks": ["entrance_exam", "entrance_exam"],
    }
    assert client().post("/admin/mentors", json=payload).status_code == 422


def test_search_endpoint_supports_server_side_filter_search_and_pagination():
    app.dependency_overrides[require_admin] = admin
    c = client()
    for first_name in ("Alpha", "Beta", "Gamma"):
        response = c.post(
            "/admin/mentors",
            json={"first_name": first_name, "last_name": "Advisor", "mentor_tracks": ["physics_olympiad"]},
        )
        assert response.status_code == 201

    response = c.get("/mentors/search?mentor_tracks=physics_olympiad&q=Advisor&offset=1&limit=1")
    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 3
    assert len(body["items"]) == 1
    assert body["facets"]["physics_olympiad"] == 3


def test_inactive_mentor_is_not_available_by_public_id():
    app.dependency_overrides[require_admin] = admin
    c = client()
    created = c.post(
        "/admin/mentors",
        json={
            "first_name": "Hidden", "last_name": "Advisor", "mentor_tracks": ["entrance_exam"],
            "status": "inactive", "is_public": True,
        },
    )
    assert created.status_code == 201
    assert c.get("/mentors/" + str(created.json()["id"])).status_code == 404


def test_reject_insecure_profile_image_url():
    app.dependency_overrides[require_admin] = admin
    payload = {
        "first_name": "Test", "last_name": "Mentor", "mentor_tracks": ["computer_olympiad"],
        "image_url": "http://example.com/a.jpg",
    }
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



def test_tutor_public_profile_includes_structured_teaching_details():
    app.dependency_overrides[require_admin] = admin
    c = client()
    payload = {
        "first_name": "Sample", "last_name": "Tutor", "field": "physics",
        "bio": "A concise teaching profile",
        "specialties": "Mechanics and electromagnetism",
        "teaching_topics": "Mechanics\nElectromagnetism\nThermodynamics",
        "teaching_method": "Concept-first explanations followed by guided problem solving.",
        "sample_lesson_title": "Introduction to mechanics",
        "sample_lesson_url": "https://example.com/sample-lesson",
        "is_public": True, "status": "active",
    }
    created = c.post("/admin/tutors", json=payload)
    assert created.status_code == 201
    profile = c.get("/tutors/" + str(created.json()["id"]))
    assert profile.status_code == 200
    assert profile.json()["teaching_topics"] == payload["teaching_topics"]
    assert profile.json()["teaching_method"] == payload["teaching_method"]
    assert profile.json()["sample_lesson_title"] == payload["sample_lesson_title"]
    assert profile.json()["sample_lesson_url"] == payload["sample_lesson_url"]


def test_tutor_sample_lesson_must_use_https():
    app.dependency_overrides[require_admin] = admin
    payload = {
        "first_name": "Sample", "last_name": "Tutor", "field": "computer",
        "sample_lesson_url": "http://example.com/lesson",
    }
    assert client().post("/admin/tutors", json=payload).status_code == 422


def test_unpublished_tutor_profile_is_not_publicly_accessible():
    app.dependency_overrides[require_admin] = admin
    c = client()
    created = c.post("/admin/tutors", json={
        "first_name": "Hidden", "last_name": "Tutor", "field": "computer",
        "is_public": False, "status": "active",
    })
    assert created.status_code == 201
    assert c.get("/tutors/" + str(created.json()["id"])).status_code == 404
