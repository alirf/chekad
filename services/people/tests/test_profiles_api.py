import os
os.environ.setdefault("DB_URL", "sqlite://")
os.environ.setdefault("MEDIA_ALLOWED_EXTERNAL_HOSTS", "cdn.example.org,example.com")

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
    assert public[0]["medals"] is None
    assert public[0]["credentials_verified"] is False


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
    assert c.get("/mentors/search?q=ADVISOR").json()["total"] == 3
    beyond = c.get("/mentors/search?offset=3&limit=1")
    assert beyond.status_code == 200
    assert beyond.json()["items"] == []
    assert beyond.json()["total"] == 3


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

def test_profile_seo_metadata_round_trip_and_public_api_privacy():
    app.dependency_overrides[require_admin] = admin
    c = client()

    mentor_payload = {
        "first_name": "Fixture",
        "last_name": "Mentor",
        "mentor_tracks": ["physics_olympiad"],
        "seo_title": "Mentor SEO title",
        "seo_description": "Mentor profile description",
        "og_title": "Mentor OG title",
        "focus_terms": ["mentor phrase"],
        "robots_index": False,
    }
    mentor = c.post("/admin/mentors", json=mentor_payload)
    assert mentor.status_code == 201, mentor.text
    assert mentor.json()["focus_terms"] == ["mentor phrase"]
    public_mentor = c.get("/mentors?mentor_tracks=physics_olympiad").json()[0]
    assert public_mentor["seo_title"] == "Mentor SEO title"
    assert public_mentor["og_title"] == "Mentor OG title"
    assert "focus_terms" not in public_mentor
    updated_mentor = {**mentor_payload, "seo_title": "Updated mentor SEO title"}
    mentor_update = c.put(f"/admin/mentors/{mentor.json()['id']}", json=updated_mentor)
    assert mentor_update.status_code == 200
    assert mentor_update.json()["seo_title"] == "Updated mentor SEO title"

    tutor_payload = {
        "first_name": "Fixture",
        "last_name": "Tutor",
        "field": "physics",
        "bio": "A truthful tutor biography",
        "image_url": "https://cdn.example.org/tutor.webp",
        "image_alt": "Tutor portrait alt",
        "status": "active",
        "is_public": True,
        "seo_title": "Tutor SEO title",
        "seo_description": "Tutor profile description",
        "robots_index": True,
        "og_title": "Tutor OG title",
        "og_image_url": "https://cdn.example.org/tutor-social.webp",
        "og_image_alt": "Tutor social image alt",
        "focus_terms": ["tutor phrase"],
    }
    tutor = c.post("/admin/tutors", json=tutor_payload)
    assert tutor.status_code == 201, tutor.text
    tutor_id = tutor.json()["id"]
    assert tutor.json()["focus_terms"] == ["tutor phrase"]
    update_payload = {**tutor_payload, "canonical_path": f"/tutoring/{tutor_id}"}
    tutor_update = c.put(f"/admin/tutors/{tutor_id}", json=update_payload)
    assert tutor_update.status_code == 200, tutor_update.text
    assert tutor_update.json()["canonical_path"] == f"/tutoring/{tutor_id}"
    assert tutor_update.json()["focus_terms"] == ["tutor phrase"]

    public_tutor = c.get(f"/tutors/{tutor_id}")
    assert public_tutor.status_code == 200
    for field in ("seo_title", "seo_description", "canonical_path", "robots_index", "og_title", "og_image_url", "og_image_alt", "image_alt"):
        assert public_tutor.json()[field] == update_payload[field]
    assert "focus_terms" not in public_tutor.json()


def test_profile_seo_validation_blocks_insecure_paths_and_private_indexing():
    app.dependency_overrides[require_admin] = admin
    c = client()
    invalid_canonical = c.post("/admin/tutors", json={
        "first_name": "Invalid", "last_name": "Canonical", "field": "physics",
        "canonical_path": "https://evil.example/",
    })
    assert invalid_canonical.status_code == 422
    invalid_image = c.post("/admin/tutors", json={
        "first_name": "Invalid", "last_name": "Image", "field": "physics",
        "og_image_url": "http://example.org/a.jpg",
    })
    assert invalid_image.status_code == 422
    private_profile = c.post("/admin/tutors", json={
        "first_name": "Private", "last_name": "Tutor", "field": "physics",
        "status": "inactive", "is_public": False, "robots_index": True,
    })
    assert private_profile.status_code == 422
    mentor_indexed = c.post("/admin/mentors", json={
        "first_name": "Private", "last_name": "Mentor",
        "mentor_tracks": ["entrance_exam"], "robots_index": True,
    })
    assert mentor_indexed.status_code == 422


def test_profile_seo_create_and_update_require_admin():
    c = client()
    payload = {
        "first_name": "Unauthorized",
        "last_name": "Profile",
        "field": "physics",
        "seo_title": "Must not be stored",
    }
    same_origin = {"Origin": "http://testserver"}
    assert c.post("/admin/tutors", json=payload, headers=same_origin).status_code == 401
    assert c.put("/admin/tutors/1", json=payload, headers=same_origin).status_code == 401
    assert c.get("/admin/tutors").status_code == 401



def test_public_mentor_profile_exposes_seo_but_not_operational_fields():
    app.dependency_overrides[require_admin] = admin
    c = client()
    created = c.post(
        "/admin/mentors",
        json={
            "first_name": "Public", "last_name": "Mentor",
            "field": "physics", "mentor_tracks": ["physics_olympiad"],
            "bio": "A verified public profile",
            "seo_title": "Public Mentor SEO",
            "seo_description": "A public profile description",
            "og_title": "Mentor social title",
            "og_description": "Mentor social description",
            "og_image_url": "https://cdn.example.org/mentor.webp",
            "og_image_alt": "Mentor social image",
            "focus_terms": ["منتور المپیاد"],
            "robots_index": False, "robots_follow": True,
            "status": "active", "is_public": True, "capacity": 4,
        },
    )
    assert created.status_code == 201, created.text
    mentor_id = created.json()["id"]
    update = dict(created.json())
    update.update({
        "first_name": "Public", "last_name": "Mentor",
        "field": "physics", "mentor_tracks": ["physics_olympiad"],
        "robots_index": True, "canonical_path": f"/mentorship/{mentor_id}",
        "robots_follow": False,
        "status": "active", "is_public": True,
    })
    updated = c.put(f"/admin/mentors/{mentor_id}", json=update)
    assert updated.status_code == 200, updated.text
    assert updated.json()["robots_index"] is True

    public = c.get(f"/mentors/{mentor_id}")
    assert public.status_code == 200
    body = public.json()
    assert body["seo_title"] == "Public Mentor SEO"
    assert body["canonical_path"] == f"/mentorship/{mentor_id}"
    assert body["robots_follow"] is False
    assert body["og_title"] == "Mentor social title"
    assert body["og_image_alt"] == "Mentor social image"
    assert "focus_terms" not in body
    for field in ("capacity", "current_load", "status", "is_public"):
        assert field not in body
    admin_row = c.get("/admin/mentors").json()[0]
    assert admin_row["capacity"] == 4
    assert admin_row["status"] == "active"
    assert admin_row["focus_terms"] == ["منتور المپیاد"]


def test_public_profile_collections_and_details_filter_unpublished_profiles_and_hide_operational_fields():
    app.dependency_overrides[require_admin] = admin
    c = client()

    public_mentor = c.post("/admin/mentors", json={
        "first_name": "Visible", "last_name": "Mentor",
        "mentor_tracks": ["physics_olympiad"], "field": "physics",
        "bio": "Public mentor biography", "capacity": 7, "is_public": True, "status": "active",
    })
    inactive_mentor = c.post("/admin/mentors", json={
        "first_name": "Inactive", "last_name": "Mentor",
        "mentor_tracks": ["physics_olympiad"], "is_public": True, "status": "inactive",
    })
    private_mentor = c.post("/admin/mentors", json={
        "first_name": "Private", "last_name": "Mentor",
        "mentor_tracks": ["physics_olympiad"], "is_public": False, "status": "active",
    })
    assert public_mentor.status_code == 201
    assert inactive_mentor.status_code == 201
    assert private_mentor.status_code == 201

    public_tutor = c.post("/admin/tutors", json={
        "first_name": "Visible", "last_name": "Tutor", "field": "computer",
        "bio": "Public tutor biography", "capacity": 9, "is_public": True, "status": "active",
    })
    inactive_tutor = c.post("/admin/tutors", json={
        "first_name": "Inactive", "last_name": "Tutor", "field": "physics",
        "is_public": True, "status": "inactive",
    })
    private_tutor = c.post("/admin/tutors", json={
        "first_name": "Private", "last_name": "Tutor", "field": "physics",
        "is_public": False, "status": "active",
    })
    assert public_tutor.status_code == 201
    assert inactive_tutor.status_code == 201
    assert private_tutor.status_code == 201

    mentor_id = public_mentor.json()["id"]
    tutor_id = public_tutor.json()["id"]
    public_mentors = c.get("/mentors").json()
    public_tutors = c.get("/tutors").json()

    assert [row["id"] for row in public_mentors] == [mentor_id]
    assert [row["id"] for row in public_tutors] == [tutor_id]
    assert c.get("/mentors/" + str(inactive_mentor.json()["id"])).status_code == 404
    assert c.get("/mentors/" + str(private_mentor.json()["id"])).status_code == 404
    assert c.get("/tutors/" + str(inactive_tutor.json()["id"])).status_code == 404
    assert c.get("/tutors/" + str(private_tutor.json()["id"])).status_code == 404

    for public_row in [public_mentors[0], public_tutors[0],
                       c.get("/mentors/" + str(mentor_id)).json(),
                       c.get("/tutors/" + str(tutor_id)).json()]:
        for private_field in ("capacity", "current_load", "status", "is_public", "focus_terms"):
            assert private_field not in public_row

    mentor_search = c.get("/mentors/search").json()
    assert mentor_search["total"] == 1
    assert mentor_search["facets"]["all"] == 1
    assert len(c.get("/admin/mentors").json()) == 3
    assert len(c.get("/admin/tutors").json()) == 3


def test_profile_images_require_exact_https_host_allowlist(monkeypatch):
    app.dependency_overrides[require_admin] = admin
    monkeypatch.setenv("MEDIA_ALLOWED_EXTERNAL_HOSTS", "cdn.example.org")
    c = client()

    allowed = c.post(
        "/admin/tutors",
        json={
            "first_name": "Allowlisted",
            "last_name": "Image",
            "field": "physics",
            "image_url": "https://cdn.example.org/tutor.webp",
            "image_alt": "تصویر نمونه مدرس",
            "og_image_url": "https://cdn.example.org/tutor-social.webp",
            "og_image_alt": "تصویر اجتماعی مدرس",
        },
    )
    assert allowed.status_code == 201, allowed.text

    rejected_urls = [
        "http://cdn.example.org/tutor.webp",
        "https://evil.example/tutor.webp",
        "https://sub.cdn.example.org/tutor.webp",
        "https://cdn.example.org:8443/tutor.webp",
        "https://user@cdn.example.org/tutor.webp",
    ]
    for index, image_url in enumerate(rejected_urls):
        response = c.post(
            "/admin/tutors",
            json={
                "first_name": "Blocked",
                "last_name": f"Image{index}",
                "field": "physics",
                "image_url": image_url,
                "image_alt": "Alt text",
            },
        )
        assert response.status_code == 422, (image_url, response.text)

    rejected_og = c.post(
        "/admin/tutors",
        json={
            "first_name": "Blocked",
            "last_name": "Social",
            "field": "physics",
            "og_image_url": "https://evil.example/tutor-social.webp",
        },
    )
    assert rejected_og.status_code == 422


def test_mentor_search_normalizes_arabic_letters_diacritics_and_half_spaces():
    app.dependency_overrides[require_admin] = admin
    c = client()
    created = c.post("/admin/mentors", json={
        "first_name": "علی‌رضا", "last_name": "مشاور",
        "mentor_tracks": ["physics_olympiad"],
        "specialties": "فیزیک و مکانیک",
        "is_public": True, "status": "active",
    })
    assert created.status_code == 201, created.text

    result = c.get("/mentors/search", params={
        "mentor_tracks": "physics_olympiad", "q": "عَلِي رضا", "offset": 0, "limit": 12,
    })
    specialty = c.get("/mentors/search", params={"q": "فِيزيك", "offset": 0, "limit": 12})
    assert result.status_code == 200, result.text
    assert specialty.status_code == 200, specialty.text
    assert result.json()["total"] == 1
    assert specialty.json()["total"] == 1
    assert result.json()["items"][0]["id"] == created.json()["id"]
    assert result.json()["page"] == 1
    assert result.json()["pages"] == 1

    assert c.get("/mentors/search", params={"offset": 100001}).status_code == 422
    assert c.get("/mentors/search", params={"q": "x" * 101}).status_code == 422


def test_tutor_search_is_server_filtered_paginated_bounded_and_stable():
    app.dependency_overrides[require_admin] = admin
    c = client()
    created_ids = []
    for first_name, field, specialties in (
        ("Alpha", "physics", "مکانیک کلاسیک"),
        ("Beta", "computer", "الگوریتم و برنامه‌نویسی"),
        ("Gamma", "computer", "الگوریتم پیشرفته"),
    ):
        created = c.post("/admin/tutors", json={
            "first_name": first_name, "last_name": "Tutor", "field": field,
            "specialties": specialties, "is_public": True, "status": "active",
        })
        assert created.status_code == 201, created.text
        created_ids.append(created.json()["id"])

    filtered = c.get("/tutors/search", params={"field": "computer", "q": "الگوريتم", "offset": 0, "limit": 1})
    assert filtered.status_code == 200, filtered.text
    assert filtered.json()["total"] == 2
    assert len(filtered.json()["items"]) == 1
    assert filtered.json()["items"][0]["id"] == created_ids[1]
    assert filtered.json()["pages"] == 2

    next_page = c.get("/tutors/search", params={"field": "computer", "q": "الگوريتم", "offset": 1, "limit": 1})
    assert next_page.json()["items"][0]["id"] == created_ids[2]
    beyond = c.get("/tutors/search", params={"field": "computer", "q": "الگوريتم", "offset": 2, "limit": 1})
    assert beyond.status_code == 200
    assert beyond.json()["items"] == []
    assert beyond.json()["total"] == 2
    assert c.get("/tutors/search", params={"offset": 100001}).status_code == 422
    assert c.get("/tutors/search", params={"limit": 101}).status_code == 422
    assert c.get("/tutors/search", params={"field": "humanities"}).status_code == 422


def test_professional_profile_credentials_require_evidence_and_reverification_after_edits():
    app.dependency_overrides[require_admin] = admin
    c = client()

    mentor_payload = {
        "first_name": "Evidence", "last_name": "Mentor", "field": "physics",
        "mentor_tracks": ["physics_olympiad"], "is_public": True, "status": "active",
        "bio": "Public profile biography", "achievements": "رتبه ثبت‌شده",
        "experience": "سابقه آموزشی ثبت‌شده", "medals": "مدال طلا",
        "education": "رشته و دانشگاه ثبت‌شده",
    }
    mentor_created = c.post("/admin/mentors", json=mentor_payload)
    assert mentor_created.status_code == 201, mentor_created.text
    mentor_id = mentor_created.json()["id"]
    admin_mentor = c.get("/admin/mentors").json()[0]
    assert admin_mentor["medals"] == "مدال طلا"
    assert admin_mentor["education"] == "رشته و دانشگاه ثبت‌شده"
    assert admin_mentor["credentials_verification_note"] is None

    mentor_public = c.get(f"/mentors/{mentor_id}")
    assert mentor_public.status_code == 200
    assert mentor_public.json()["credentials_verified"] is False
    for field in ("achievements", "experience", "medals", "education"):
        assert mentor_public.json()[field] is None
    assert "credentials_verification_note" not in mentor_public.json()
    assert "credentials_verified_by" not in mentor_public.json()

    invalid_verification = {
        **mentor_payload,
        "credentials_verified": True,
        "credentials_verification_note": "مدرک",
    }
    assert c.put(f"/admin/mentors/{mentor_id}", json=invalid_verification).status_code == 422

    mentor_verified_payload = {
        **mentor_payload,
        "credentials_verified": True,
        "credentials_verification_note": "اصل مدرک تحصیلی و گواهی افتخار با نسخه ارائه‌شده تطبیق داده شد.",
    }
    mentor_verified = c.put(f"/admin/mentors/{mentor_id}", json=mentor_verified_payload)
    assert mentor_verified.status_code == 200, mentor_verified.text
    assert mentor_verified.json()["credentials_verified"] is True
    assert mentor_verified.json()["credentials_verified_at"] is not None
    assert mentor_verified.json()["credentials_verified_by"] == 1
    mentor_public = c.get(f"/mentors/{mentor_id}").json()
    assert mentor_public["credentials_verified"] is True
    assert mentor_public["medals"] == "مدال طلا"
    assert mentor_public["education"] == "رشته و دانشگاه ثبت‌شده"
    assert "credentials_verification_note" not in mentor_public
    assert "credentials_verified_by" not in mentor_public

    changed_mentor_payload = {
        **mentor_verified.json(),
        "education": "مدرک جدید تأییدنشده",
    }
    changed_mentor = c.put(f"/admin/mentors/{mentor_id}", json=changed_mentor_payload)
    assert changed_mentor.status_code == 200, changed_mentor.text
    assert changed_mentor.json()["credentials_verified"] is False
    assert changed_mentor.json()["credentials_verified_at"] is None
    assert changed_mentor.json()["credentials_verification_note"] is None
    changed_public_mentor = c.get(f"/mentors/{mentor_id}").json()
    assert changed_public_mentor["education"] is None
    assert changed_public_mentor["medals"] is None

    tutor_payload = {
        "first_name": "Evidence", "last_name": "Tutor", "field": "computer",
        "is_public": True, "status": "active",
        "experience": "سابقه تدریس ثبت‌شده", "medals": "مدال معتبر",
        "education": "تحصیلات ثبت‌شده",
    }
    tutor_created = c.post("/admin/tutors", json=tutor_payload)
    assert tutor_created.status_code == 201, tutor_created.text
    tutor_id = tutor_created.json()["id"]
    admin_tutor = c.get("/admin/tutors").json()[0]
    assert admin_tutor["experience"] == "سابقه تدریس ثبت‌شده"
    assert admin_tutor["medals"] == "مدال معتبر"
    tutor_public = c.get(f"/tutors/{tutor_id}").json()
    assert tutor_public["credentials_verified"] is False
    assert tutor_public["experience"] is None
    assert tutor_public["medals"] is None
    assert tutor_public["education"] is None

    tutor_verified_payload = {
        **tutor_payload,
        "credentials_verified": True,
        "credentials_verification_note": "مدرک تحصیلی و گواهی سابقه تدریس با اسناد ارائه‌شده تطبیق داده شد.",
    }
    tutor_verified = c.put(f"/admin/tutors/{tutor_id}", json=tutor_verified_payload)
    assert tutor_verified.status_code == 200, tutor_verified.text
    tutor_public = c.get(f"/tutors/{tutor_id}").json()
    assert tutor_public["credentials_verified"] is True
    assert tutor_public["experience"] == "سابقه تدریس ثبت‌شده"
    assert tutor_public["education"] == "تحصیلات ثبت‌شده"
    assert "credentials_verification_note" not in tutor_public

    changed_tutor_payload = {
        **tutor_verified.json(),
        "medals": "ادعای جدید بدون بررسی",
    }
    changed_tutor = c.put(f"/admin/tutors/{tutor_id}", json=changed_tutor_payload)
    assert changed_tutor.status_code == 200, changed_tutor.text
    assert changed_tutor.json()["credentials_verified"] is False
    assert c.get(f"/tutors/{tutor_id}").json()["medals"] is None


def test_public_profile_search_does_not_match_unverified_credential_text():
    app.dependency_overrides[require_admin] = admin
    c = client()
    mentor = c.post("/admin/mentors", json={
        "first_name": "Search", "last_name": "Mentor",
        "field": "physics", "mentor_tracks": ["physics_olympiad"],
        "medals": "عبارت محرمانه مدال", "education": "دانشگاه نمونه",
    })
    tutor = c.post("/admin/tutors", json={
        "first_name": "Search", "last_name": "Tutor", "field": "computer",
        "medals": "عبارت محرمانه مدرس",
    })
    assert mentor.status_code == 201
    assert tutor.status_code == 201
    assert c.get("/mentors/search?q=عبارت محرمانه مدال").json()["total"] == 0
    assert c.get("/tutors/search?q=عبارت محرمانه مدرس").json()["total"] == 0
