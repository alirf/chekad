import os
os.environ.setdefault("DB_URL", "sqlite://")
os.environ.setdefault("MEDIA_ALLOWED_EXTERNAL_HOSTS", "cdn.example.org")

from datetime import datetime, timedelta, timezone
from io import BytesIO

from PIL import Image
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models
from app.db import Base, get_db
from app.main import app, require_admin, require_student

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


def test_admin_endpoints_require_authentication():
    response = client().get("/admin/articles")
    assert response.status_code == 401


def test_article_draft_is_hidden_until_published():
    app.dependency_overrides[require_admin] = admin
    c = client()
    payload = {
        "slug": "sample-article", "title": "Sample article",
        "excerpt": "Summary", "body": "Body", "category": "Physics",
        "tags": "physics,olympiad", "status": "draft",
    }
    created = c.post("/admin/articles", json=payload)
    assert created.status_code == 201
    assert created.json()["slug"] == "sample-article"
    assert c.get("/articles").json() == []

    payload["status"] = "published"
    updated = c.put(f"/admin/articles/{created.json()['id']}", json=payload)
    assert updated.status_code == 200
    assert updated.json()["content_updated_at"] == updated.json()["published_at"]
    public = c.get("/articles").json()
    assert len(public) == 1
    assert public[0]["title"] == "Sample article"
    published_content_time = updated.json()["content_updated_at"]

    seo_only = {**payload, "seo_title": "Article SEO", "seo_description": "Article SEO description"}
    seo_saved = c.put(f"/admin/articles/{created.json()['id']}", json=seo_only)
    assert seo_saved.status_code == 200
    assert seo_saved.json()["content_updated_at"] == published_content_time

    edited = {**seo_only, "body": "A materially revised article body."}
    content_saved = c.put(f"/admin/articles/{created.json()['id']}", json=edited)
    assert content_saved.status_code == 200
    assert content_saved.json()["content_updated_at"] > published_content_time


def test_exam_create_and_public_filter():
    app.dependency_overrides[require_admin] = admin
    c = client()
    payload = {
        "slug": "physics-stage-one", "title": "Physics stage one",
        "field": "physics", "stage": "Stage 1", "duration_minutes": 120,
        "status": "upcoming",
    }
    response = c.post("/admin/exams", json=payload)
    assert response.status_code == 201
    assert response.json()["track"] == "olympiad"
    assert response.json()["robots_index"] is True
    assert response.json()["published_at"] is not None
    assert response.json()["content_updated_at"] == response.json()["published_at"]
    listing = c.get("/exams?track=olympiad&field=physics")
    assert listing.status_code == 200 and len(listing.json()) == 1
    public = listing.json()[0]
    assert public["slug"] == "physics-stage-one"
    assert "id" not in public and "results_published" not in public and "focus_terms" not in public
    assert "registration_url" not in public
    detail = c.get("/exams/physics-stage-one")
    assert detail.status_code == 200
    assert detail.json()["title"] == "Physics stage one"
    assert "results_published" not in detail.json() and "id" not in detail.json()
    assert "registration_url" not in detail.json()
    assert not ({"questions", "answers", "attempts", "correct_answer", "registrations"} & set(detail.json()))

    seo_update = {**payload, "seo_title": "Physics exam SEO", "seo_description": "Public exam description",
        "canonical_path": "/exams/physics-stage-one", "robots_index": False,
        "og_title": "Physics exam OG", "og_description": "OG description"}
    updated = c.put(f"/admin/exams/{response.json()['id']}", json=seo_update)
    assert updated.status_code == 200
    refreshed = c.get("/exams/physics-stage-one")
    assert refreshed.json()["seo_title"] == "Physics exam SEO"
    assert refreshed.json()["seo_description"] == "Public exam description"
    assert refreshed.json()["robots_index"] is False
    assert refreshed.json()["og_title"] == "Physics exam OG"
    assert refreshed.json()["content_updated_at"] == response.json()["content_updated_at"]

    content_update = {**seo_update, "description": "Meaningful public exam description update"}
    content_updated = c.put(f"/admin/exams/{response.json()['id']}", json=content_update)
    assert content_updated.status_code == 200
    assert content_updated.json()["content_updated_at"] > response.json()["content_updated_at"]

    content_time_before_results = content_updated.json()["content_updated_at"]
    published_results = c.patch(
        f"/admin/exams/{response.json()['id']}/results",
        json={"results_published": True},
        headers={"Origin": "http://testserver"},
    )
    assert published_results.status_code == 200
    exam_after_results = c.get("/exams/physics-stage-one").json()
    assert exam_after_results["content_updated_at"] > content_time_before_results
    unchanged_results = c.patch(
        f"/admin/exams/{response.json()['id']}/results",
        json={"results_published": True},
        headers={"Origin": "http://testserver"},
    )
    assert unchanged_results.status_code == 200
    assert c.get("/exams/physics-stage-one").json()["content_updated_at"] == exam_after_results["content_updated_at"]

    assert c.get("/exams?track=konkur&field=physics").status_code == 422
    assert c.get("/exams/unknown-exam").status_code == 404

    competitor = c.post("/admin/exams", json={
        "slug": "konkur-experimental-sciences", "title": "Fixture exam",
        "track": "konkur", "field": "experimental_sciences", "year": 1405,
        "exam_type": "آزمایشی", "session": "نوبت اول", "status": "completed",
    })
    assert competitor.status_code == 201
    competitor_public = c.get("/exams/konkur-experimental-sciences")
    assert competitor_public.status_code == 200
    assert competitor_public.json()["track"] == "konkur"
    assert competitor_public.json()["field"] == "experimental_sciences"
    assert competitor_public.json()["year"] == 1405
    assert len(c.get("/exams?track=konkur&field=experimental_sciences&status=completed").json()) == 1
    deleted = c.delete(f"/admin/exams/{competitor.json()['id']}")
    assert deleted.status_code == 200
    assert c.get("/exams/konkur-experimental-sciences").status_code == 404

    draft = c.post("/admin/exams", json={
        "slug": "private-draft-exam", "title": "Private draft",
        "field": "computer", "status": "draft",
    })
    assert draft.status_code == 201
    assert draft.json()["robots_index"] is False
    assert c.get("/exams/private-draft-exam").status_code == 404
    assert all(item["slug"] != "private-draft-exam" for item in c.get("/exams").json())



def test_page_sections_and_layout_round_trip():
    app.dependency_overrides[require_admin] = admin
    c = client()
    payload = {
        "slug": "about-chekad", "title": "About", "description": "About page",
        "layout": "wide", "seo_title": "About us",
        "seo_description": "About description",
        "sections": [
            {"type": "heading", "title": "Our mission", "body": "Make olympiad learning accessible"},
            {"type": "features", "title": "What we do", "items": ["Physics", "Computer"]},
            {
                "type": "image",
                "image_url": "https://cdn.example.org/cms-section.webp",
                "image_alt": "CMS section image alternative",
                "title": "CMS section image caption",
            },
        ],
        "status": "published",
    }
    created = c.post("/admin/pages", json=payload)
    assert created.status_code == 201
    public = c.get("/pages/about-chekad")
    assert public.status_code == 200
    assert public.json()["layout"] == "wide"
    assert public.json()["sections"][1]["items"] == ["Physics", "Computer"]
    assert public.json()["sections"][2]["image_alt"] == "CMS section image alternative"
    assert public.json()["sections"][2]["title"] == "CMS section image caption"
    assert "id" not in public.json()
    assert "status" not in public.json()
    assert "id" not in c.get("/pages").json()[0]
    assert "status" not in c.get("/pages").json()[0]


def test_cms_preview_is_admin_only_noindex_non_cacheable_and_publicly_hidden():
    c = client()
    payload = {
        "slug": "private-draft-preview",
        "title": "Private draft title",
        "description": "Private draft description",
        "content": "Private draft preview body",
        "status": "draft",
        "focus_terms": ["internal-only-term"],
    }

    # The preview endpoint is not a public read path.
    anonymous = c.get("/admin/pages/by-slug/private-draft-preview/preview")
    assert anonymous.status_code == 401

    app.dependency_overrides[require_admin] = admin
    created = c.post("/admin/pages", json=payload)
    assert created.status_code == 201
    assert created.json()["status"] == "draft"

    # Public CMS reads must continue to hide Draft content.
    public = c.get("/pages/private-draft-preview")
    assert public.status_code == 404
    assert c.get("/pages").json() == []

    preview = c.get("/admin/pages/by-slug/private-draft-preview/preview")
    assert preview.status_code == 200
    assert preview.json()["title"] == "Private draft title"
    assert preview.json()["content"] == "Private draft preview body"
    assert preview.json()["status"] == "draft"
    assert "focus_terms" not in preview.json()
    assert preview.headers["cache-control"] == "private, no-store, max-age=0"
    assert preview.headers["x-robots-tag"] == "noindex, nofollow, noarchive"
    assert preview.headers["referrer-policy"] == "no-referrer"

    missing = c.get("/admin/pages/by-slug/missing-draft/preview")
    assert missing.status_code == 404
    malformed = c.get("/admin/pages/by-slug/Uppercase/preview")
    assert malformed.status_code == 404


def test_cms_page_publish_update_unpublish_republish_and_delete_cycle():
    app.dependency_overrides[require_admin] = admin
    c = client()
    payload = {
        "slug": "cms-lifecycle-fixture",
        "title": "Draft lifecycle title",
        "content": "Draft lifecycle body",
        "seo_title": "Draft lifecycle SEO",
        "status": "draft",
    }
    created = c.post("/admin/pages", json=payload)
    assert created.status_code == 201
    page_id = created.json()["id"]

    assert c.get("/pages/cms-lifecycle-fixture").status_code == 404
    assert all(row["slug"] != "cms-lifecycle-fixture" for row in c.get("/pages").json())
    assert c.get("/admin/pages/by-slug/cms-lifecycle-fixture/preview").json()["title"] == "Draft lifecycle title"

    payload["status"] = "published"
    published = c.put(f"/admin/pages/{page_id}", json=payload)
    assert published.status_code == 200
    public = c.get("/pages/cms-lifecycle-fixture")
    assert public.status_code == 200
    assert public.json()["title"] == "Draft lifecycle title"
    assert public.json()["seo_title"] == "Draft lifecycle SEO"
    assert "id" not in public.json()
    assert "status" not in public.json()

    payload["title"] = "Updated lifecycle title"
    payload["content"] = "Updated lifecycle body"
    payload["seo_title"] = "Updated lifecycle SEO"
    updated = c.put(f"/admin/pages/{page_id}", json=payload)
    assert updated.status_code == 200
    refreshed = c.get("/pages/cms-lifecycle-fixture")
    assert refreshed.status_code == 200
    assert refreshed.json()["title"] == "Updated lifecycle title"
    assert refreshed.json()["content"] == "Updated lifecycle body"
    assert refreshed.json()["seo_title"] == "Updated lifecycle SEO"

    payload["status"] = "draft"
    unpublished = c.put(f"/admin/pages/{page_id}", json=payload)
    assert unpublished.status_code == 200
    assert unpublished.json()["status"] == "draft"
    assert c.get("/pages/cms-lifecycle-fixture").status_code == 404
    assert all(row["slug"] != "cms-lifecycle-fixture" for row in c.get("/pages").json())
    private_preview = c.get("/admin/pages/by-slug/cms-lifecycle-fixture/preview")
    assert private_preview.status_code == 200
    assert private_preview.json()["title"] == "Updated lifecycle title"

    payload["status"] = "published"
    republished = c.put(f"/admin/pages/{page_id}", json=payload)
    assert republished.status_code == 200
    assert c.get("/pages/cms-lifecycle-fixture").json()["seo_title"] == "Updated lifecycle SEO"

    deleted = c.delete(f"/admin/pages/{page_id}")
    assert deleted.status_code == 200
    assert c.get("/pages/cms-lifecycle-fixture").status_code == 404
    assert c.get("/admin/pages/by-slug/cms-lifecycle-fixture/preview").status_code == 404


def test_published_cms_page_requires_real_content():
    app.dependency_overrides[require_admin] = admin
    c = client()
    response = c.post("/admin/pages", json={
        "slug": "empty-published-page",
        "title": "Empty page",
        "status": "published",
    })
    assert response.status_code == 422

    cta_only = c.post("/admin/pages", json={
        "slug": "cta-label-only",
        "title": "CTA label without an action",
        "sections": [{"type": "cta", "button_label": "ادامه"}],
        "status": "published",
    })
    assert cta_only.status_code == 422


def test_page_rejects_unsafe_section_image():
    app.dependency_overrides[require_admin] = admin
    payload = {
        "slug": "unsafe-image", "title": "Unsafe",
        "sections": [{"type": "image", "image_url": "javascript:alert(1)"}],
    }
    assert client().post("/admin/pages", json=payload).status_code == 422


def test_page_section_alt_text_has_accessible_length_limit():
    app.dependency_overrides[require_admin] = admin
    payload = {
        "slug": "long-image-alt",
        "title": "Long image alt",
        "sections": [{
            "type": "image",
            "image_url": "https://cdn.example.org/long-alt.webp",
            "image_alt": "x" * 251,
        }],
    }
    assert client().post("/admin/pages", json=payload).status_code == 422


def test_admin_can_delete_exam():
    app.dependency_overrides[require_admin] = admin
    c = client()
    payload = {"slug": "delete-me", "title": "Delete me", "field": "computer"}
    created = c.post("/admin/exams", json=payload)
    assert created.status_code == 201
    response = c.delete("/admin/exams/" + str(created.json()["id"]))
    assert response.status_code == 200
    assert c.get("/exams").json() == []



def test_authenticated_png_upload_is_saved_and_publicly_readable(tmp_path, monkeypatch):
    import app.main as content_main
    monkeypatch.setattr(content_main, "MEDIA_DIR", tmp_path)
    app.dependency_overrides[require_admin] = admin
    c = client()
    image_buffer = BytesIO()
    Image.new("RGB", (640, 360), (30, 90, 160)).save(image_buffer, format="PNG")
    png = image_buffer.getvalue()
    response = c.post(
        "/admin/media",
        files={"file": ("cover.png", png, "image/png")},
    )
    assert response.status_code == 201
    url = response.json()["url"]
    assert url.startswith("/api/content/media/")
    association = c.post(
        "/admin/media/associate",
        json={
            "owner_type": "site_page",
            "owner_id": "42",
            "is_public": True,
            "assets": [{
                "url": url,
                "purpose": "cover",
                "alt_text": "تصویر آزمایشی صفحه",
                "is_decorative": False,
                "sort_order": 0,
            }],
        },
    )
    assert association.status_code == 200, association.text
    filename = url.rsplit("/", 1)[-1]
    stored = c.get("/media/" + filename)
    assert stored.status_code == 200
    with Image.open(BytesIO(stored.content)) as normalized:
        assert normalized.format == "PNG"
        assert normalized.size == (640, 360)


def test_media_upload_rejects_non_image_files():
    app.dependency_overrides[require_admin] = admin
    response = client().post(
        "/admin/media",
        files={"file": ("not-image.txt", b"plain text", "text/plain")},
    )
    assert response.status_code == 415



def test_student_can_register_cancel_and_re_register_for_matching_exam():
    app.dependency_overrides[require_admin] = admin
    app.dependency_overrides[require_student] = lambda: {
        "id": 41,
        "field": "physics",
        "first_name": "آرمان",
        "last_name": "رضایی",
    }
    c = client()
    created = c.post(
        "/admin/exams",
        json={
            "slug": "physics-qualifier-2027",
            "title": "آزمون انتخابی فیزیک",
            "field": "physics",
            "stage": "مرحله آزمایشی",
            "starts_at": "2027-01-15T10:00:00+03:30",
            "duration_minutes": 120,
            "status": "upcoming",
        },
    )
    assert created.status_code == 201
    exam_id = created.json()["id"]

    listing = c.get("/student/exams")
    assert listing.status_code == 200
    assert listing.json()["total"] == 1
    assert listing.json()["items"][0]["can_register"] is True
    assert listing.json()["items"][0]["is_registered"] is False

    registered = c.post(
        f"/student/exams/{exam_id}/register",
        headers={"Origin": "http://testserver"},
    )
    assert registered.status_code == 201
    assert registered.json()["status"] == "registered"

    duplicate = c.post(
        f"/student/exams/{exam_id}/register",
        headers={"Origin": "http://testserver"},
    )
    assert duplicate.status_code == 200

    assert c.get("/student/exams").json()["items"][0]["is_registered"] is True

    cancelled = c.delete(
        f"/student/exams/{exam_id}/register",
        headers={"Origin": "http://testserver"},
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"

    registered_again = c.post(
        f"/student/exams/{exam_id}/register",
        headers={"Origin": "http://testserver"},
    )
    assert registered_again.status_code == 201
    assert c.get("/student/exams").json()["items"][0]["is_registered"] is True

    admin_list = c.get("/admin/exam-registrations?status=registered")
    assert admin_list.status_code == 200
    assert admin_list.json()["total"] == 1
    assert admin_list.json()["items"][0]["student_auth_id"] == 41


def test_student_cannot_register_for_another_field_or_closed_exam():
    app.dependency_overrides[require_admin] = admin
    app.dependency_overrides[require_student] = lambda: {"id": 41, "field": "physics"}
    c = client()

    computer = c.post(
        "/admin/exams",
        json={"slug": "computer-contest", "title": "Computer Contest", "field": "computer", "status": "upcoming"},
    ).json()
    closed = c.post(
        "/admin/exams",
        json={"slug": "closed-physics", "title": "Closed Physics", "field": "physics", "status": "closed"},
    ).json()

    wrong_field = c.post(
        f"/student/exams/{computer['id']}/register",
        headers={"Origin": "http://testserver"},
    )
    assert wrong_field.status_code == 403

    closed_response = c.post(
        f"/student/exams/{closed['id']}/register",
        headers={"Origin": "http://testserver"},
    )
    assert closed_response.status_code == 409


def test_student_exam_registration_requires_authentication_and_same_origin():
    c = client()
    assert c.get("/student/exams").status_code == 401

    app.dependency_overrides[require_student] = lambda: {"id": 41, "field": "physics"}
    app.dependency_overrides[require_admin] = admin
    exam = c.post(
        "/admin/exams",
        json={"slug": "origin-test", "title": "Origin test", "field": "physics", "status": "upcoming"},
    ).json()
    forbidden = c.post(f"/student/exams/{exam['id']}/register")
    assert forbidden.status_code == 403



def test_online_exam_auto_and_manual_grading_only_reveal_released_results():
    app.dependency_overrides[require_admin] = admin
    app.dependency_overrides[require_student] = lambda: {
        "id": 41,
        "field": "physics",
        "first_name": "آرمان",
        "last_name": "رضایی",
    }
    c = client()
    start = datetime.now(timezone.utc) - timedelta(minutes=5)
    created = c.post(
        "/admin/exams",
        json={
            "slug": "online-physics-exam",
            "title": "آزمون آنلاین فیزیک",
            "field": "physics",
            "stage": "آزمایشی",
            "starts_at": start.isoformat(),
            "duration_minutes": 60,
            "status": "upcoming",
        },
    )
    assert created.status_code == 201
    exam_id = created.json()["id"]

    choice = c.post(
        f"/admin/exams/{exam_id}/questions",
        headers={"Origin": "http://testserver"},
        json={
            "position": 1,
            "question_type": "single_choice",
            "prompt": "کدام گزینه قانون دوم نیوتن را بیان می‌کند؟",
            "options": ["F=ma", "E=mc2", "V=IR"],
            "correct_answer": "F=ma",
            "points": 2,
        },
    )
    assert choice.status_code == 201
    written = c.post(
        f"/admin/exams/{exam_id}/questions",
        headers={"Origin": "http://testserver"},
        json={
            "position": 2,
            "question_type": "written",
            "prompt": "قانون دوم نیوتن را با بیان خود توضیح بده.",
            "points": 3,
        },
    )
    assert written.status_code == 201

    registered = c.post(
        f"/student/exams/{exam_id}/register",
        headers={"Origin": "http://testserver"},
    )
    assert registered.status_code == 201

    started = c.post(
        f"/student/exams/{exam_id}/attempt/start",
        headers={"Origin": "http://testserver"},
    )
    assert started.status_code == 201
    attempt = c.get(f"/student/exams/{exam_id}/attempt")
    assert attempt.status_code == 200
    assert len(attempt.json()["questions"]) == 2
    assert "correct_answer" not in attempt.json()["questions"][0]

    saved = c.put(
        f"/student/exams/{exam_id}/attempt/answers",
        headers={"Origin": "http://testserver"},
        json={"answers": [
            {"question_id": choice.json()["id"], "answer_text": "F=ma"},
            {"question_id": written.json()["id"], "answer_text": "شتاب با نیروی خالص نسبت مستقیم دارد."},
        ]},
    )
    assert saved.status_code == 200

    submitted = c.post(
        f"/student/exams/{exam_id}/attempt/submit",
        headers={"Origin": "http://testserver"},
    )
    assert submitted.status_code == 200
    assert submitted.json()["status"] == "submitted"
    hidden = c.get(f"/student/exams/{exam_id}/result")
    assert hidden.status_code == 409

    admin_attempts = c.get(f"/admin/exams/{exam_id}/attempts")
    assert admin_attempts.status_code == 200
    attempt_row = admin_attempts.json()["items"][0]
    assert attempt_row["earned_score"] == 2
    written_answer = next(row for row in attempt_row["answers"] if row["question_type"] == "written")
    graded = c.patch(
        f"/admin/exams/{exam_id}/attempts/{attempt_row['id']}/answers/{written_answer['id']}",
        headers={"Origin": "http://testserver"},
        json={"earned_points": 2, "grader_note": "توضیح درست بود؛ یک نکته تکمیلی لازم داشت."},
    )
    assert graded.status_code == 200
    assert graded.json()["attempt_status"] == "graded"

    published = c.patch(
        f"/admin/exams/{exam_id}/results",
        headers={"Origin": "http://testserver"},
        json={"results_published": True},
    )
    assert published.status_code == 200
    result = c.get(f"/student/exams/{exam_id}/result")
    assert result.status_code == 200
    assert result.json()["earned_score"] == 4
    assert result.json()["max_score"] == 5
    assert result.json()["percentage"] == 80
    assert result.json()["answers"][0]["correct_answer"] == "F=ma"
    assert result.json()["answers"][1]["grader_note"] == "توضیح درست بود؛ یک نکته تکمیلی لازم داشت."


def test_online_exam_rejects_unregistered_students_and_wrong_field():
    app.dependency_overrides[require_admin] = admin
    app.dependency_overrides[require_student] = lambda: {"id": 41, "field": "physics"}
    c = client()
    start = datetime.now(timezone.utc) - timedelta(minutes=2)
    exam = c.post(
        "/admin/exams",
        json={
            "slug": "registered-only-online",
            "title": "آزمون آنلاین",
            "field": "physics",
            "starts_at": start.isoformat(),
            "duration_minutes": 30,
            "status": "upcoming",
        },
    ).json()
    assert c.post(
        f"/student/exams/{exam['id']}/attempt/start",
        headers={"Origin": "http://testserver"},
    ).status_code == 403



def test_published_article_slug_change_creates_permanent_redirect_and_flattens_history():
    app.dependency_overrides[require_admin] = admin
    c = client()
    payload = {"slug": "route-old", "title": "Fixture article", "excerpt": "Fixture", "body": "Fixture body", "status": "published"}
    created = c.post("/admin/articles", json=payload)
    assert created.status_code == 201
    article_id = created.json()["id"]

    payload["slug"] = "route-middle"
    assert c.put(f"/admin/articles/{article_id}", json=payload).status_code == 200
    assert c.get("/redirects/resolve", params={"path": "/blog/route-old"}).json() == {
        "target_path": "/blog/route-middle", "status_code": 301,
    }

    payload["slug"] = "route-final"
    assert c.put(f"/admin/articles/{article_id}", json=payload).status_code == 200
    assert c.get("/redirects/resolve", params={"path": "/blog/route-old"}).json()["target_path"] == "/blog/route-final"
    assert c.get("/redirects/resolve", params={"path": "/blog/route-middle"}).json()["target_path"] == "/blog/route-final"


def test_published_page_and_exam_slug_changes_create_redirects():
    app.dependency_overrides[require_admin] = admin
    c = client()
    page = c.post("/admin/pages", json={"slug": "page-before", "title": "Fixture page", "content": "Fixture page body", "status": "published"})
    assert page.status_code == 201
    assert c.put(f"/admin/pages/{page.json()['id']}", json={"slug": "page-after", "title": "Fixture page", "content": "Fixture page body", "status": "published"}).status_code == 200
    assert c.get("/redirects/resolve", params={"path": "/pages/page-before"}).json()["target_path"] == "/pages/page-after"

    exam = c.post("/admin/exams", json={"slug": "exam-before", "title": "Fixture exam", "field": "physics", "status": "upcoming"})
    assert exam.status_code == 201
    assert c.put(f"/admin/exams/{exam.json()['id']}", json={"slug": "exam-after", "title": "Fixture exam", "field": "physics", "status": "upcoming"}).status_code == 200
    assert c.get("/redirects/resolve", params={"path": "/exams/exam-before"}).json()["target_path"] == "/exams/exam-after"


def test_redirect_admin_rejects_external_paths_self_redirects_chains_and_unconfirmed_legacy_targets():
    app.dependency_overrides[require_admin] = admin
    c = client()
    assert c.post("/admin/redirects", json={"source_path": "/blog/old", "target_path": "https://evil.example"}).status_code == 422
    assert c.post("/admin/redirects", json={"source_path": "/blog/same", "target_path": "/blog/same"}).status_code == 422
    assert c.post("/admin/redirects", json={"source_path": "/resources/physics", "target_path": "/resources/computer"}).status_code == 422
    assert c.post("/admin/redirects", json={"source_path": "/resources/computer", "target_path": "/blog/resources"}).status_code == 201
    assert c.post("/admin/redirects", json={"source_path": "/blog/old", "target_path": "/blog/new"}).status_code == 201
    assert c.post("/admin/redirects", json={"source_path": "/blog/new", "target_path": "/blog/newer"}).status_code == 422



def test_admin_redirect_list_create_and_delete_lifecycle():
    c = client()
    assert c.get("/admin/redirects").status_code == 401

    app.dependency_overrides[require_admin] = admin
    created = c.post(
        "/admin/redirects",
        json={"source_path": "/blog/legacy-article", "target_path": "/blog/current-article"},
    )
    assert created.status_code == 201, created.text
    redirect = created.json()
    assert redirect["status_code"] == 301
    assert redirect["source_path"] == "/blog/legacy-article"
    assert redirect["target_path"] == "/blog/current-article"

    listing = c.get("/admin/redirects")
    assert listing.status_code == 200
    assert redirect["id"] in [row["id"] for row in listing.json()]

    deleted = c.delete(f"/admin/redirects/{redirect['id']}")
    assert deleted.status_code == 200
    assert deleted.json() == {"deleted": True}
    assert c.get("/admin/redirects").json() == []
    assert c.get("/redirects/resolve", params={"path": "/blog/legacy-article"}).status_code == 404


def test_content_slugs_reject_uppercase_and_empty_segments():
    app.dependency_overrides[require_admin] = admin
    c = client()
    for slug in ("Uppercase", "bad--slug", "-leading", "trailing-", "has space"):
        response = c.post("/admin/articles", json={"slug": slug, "title": "Fixture"})
        assert response.status_code == 422, (slug, response.text)

def test_shared_seo_metadata_round_trips_and_hides_focus_terms_from_public_api():
    app.dependency_overrides[require_admin] = admin
    c = client()

    article_payload = {
        "slug": "seo-fixture-article",
        "title": "Article title",
        "excerpt": "A verified editorial summary",
        "body": "Existing article body",
        "cover_image_url": "https://cdn.example.org/article.webp",
        "cover_image_alt": "Article cover alt",
        "status": "published",
        "seo_title": "Article SEO title",
        "seo_description": "Article SEO description",
        "canonical_path": "/blog/seo-fixture-article",
        "robots_index": True,
        "robots_follow": False,
        "og_title": "Article social title",
        "og_description": "Article social description",
        "og_image_url": "https://cdn.example.org/social.webp",
        "og_image_alt": "Independent social image alt",
        "focus_terms": ["Olympiad physics", "  SEO  ", "seo"],
    }
    article = c.post("/admin/articles", json=article_payload)
    assert article.status_code == 201, article.text
    assert article.json()["focus_terms"] == ["Olympiad physics", "SEO"]
    article_public = c.get("/articles/seo-fixture-article")
    assert article_public.status_code == 200
    for field in ("seo_title", "seo_description", "canonical_path", "robots_index", "robots_follow", "og_title", "og_description", "og_image_url", "og_image_alt", "cover_image_alt"):
        assert article_public.json()[field] == article_payload[field]
    assert article_public.json()["seo_updated_at"]
    assert "focus_terms" not in article_public.json()
    assert c.get("/admin/articles").json()[0]["focus_terms"] == ["Olympiad physics", "SEO"]

    page_payload = {
        "slug": "seo-fixture-page",
        "title": "Page title",
        "description": "A real page description",
        "content": "Published CMS fixture page content.",
        "image_alt": "CMS cover alt",
        "status": "published",
        "seo_title": "Page SEO title",
        "canonical_path": "/pages/seo-fixture-page",
        "robots_index": True,
        "og_title": "Page social title",
        "og_image_alt": "Page social image alt",
        "focus_terms": ["page phrase"],
    }
    page = c.post("/admin/pages", json=page_payload)
    assert page.status_code == 201, page.text
    page_public = c.get("/pages/seo-fixture-page")
    assert page_public.status_code == 200
    assert page_public.json()["seo_title"] == "Page SEO title"
    assert page_public.json()["image_alt"] == "CMS cover alt"
    assert page_public.json()["canonical_path"] == "/pages/seo-fixture-page"
    assert "focus_terms" not in page_public.json()
    assert c.get("/admin/pages").json()[0]["focus_terms"] == ["page phrase"]

    exam_payload = {
        "slug": "seo-fixture-exam",
        "title": "Exam title",
        "field": "physics",
        "status": "upcoming",
        "cover_image_alt": "Exam cover alt",
        "seo_title": "Exam SEO title",
        "canonical_path": "/exams/seo-fixture-exam",
        "robots_index": True,
        "robots_follow": False,
        "og_description": "Exam social description",
        "focus_terms": ["exam phrase"],
    }
    exam = c.post("/admin/exams", json=exam_payload)
    assert exam.status_code == 201, exam.text
    exam_public = c.get("/exams").json()[0]
    assert exam_public["seo_title"] == "Exam SEO title"
    assert exam_public["canonical_path"] == "/exams/seo-fixture-exam"
    assert exam_public["robots_index"] is True
    assert exam_public["robots_follow"] is False
    assert exam_public["cover_image_alt"] == "Exam cover alt"
    assert "focus_terms" not in exam_public
    assert c.get("/admin/exams").json()[0]["focus_terms"] == ["exam phrase"]

    article_payload["seo_title"] = "Updated article SEO title"
    updated = c.put(f"/admin/articles/{article.json()['id']}", json=article_payload)
    assert updated.status_code == 200
    assert updated.json()["seo_title"] == "Updated article SEO title"


def test_seo_validation_rejects_external_canonical_unsafe_image_and_indexed_draft():
    app.dependency_overrides[require_admin] = admin
    c = client()
    base = {"slug": "invalid-seo", "title": "Invalid SEO"}
    invalid_cases = [
        {**base, "canonical_path": "https://evil.example/"},
        {**base, "canonical_path": "/admin"},
        {**base, "canonical_path": "/blog/some-other-article"},
        {**base, "og_image_url": "http://example.org/a.jpg"},
        {**base, "og_image_url": "//evil.example/a.jpg"},
        {**base, "status": "draft", "robots_index": True},
    ]
    for payload in invalid_cases:
        response = c.post("/admin/articles", json=payload)
        assert response.status_code == 422, (payload, response.text)

    page = c.post("/admin/pages", json={
        "slug": "unsafe-page-canonical", "title": "Unsafe",
        "canonical_path": "/about",
    })
    assert page.status_code == 422


def test_seo_create_update_and_read_are_admin_only():
    c = client()
    payload = {
        "slug": "unauthorized-seo-write",
        "title": "Unauthenticated write",
        "status": "published",
        "seo_title": "Must not be stored",
    }
    same_origin = {"Origin": "http://testserver"}
    assert c.post("/admin/articles", json=payload, headers=same_origin).status_code == 401
    assert c.put("/admin/articles/1", json=payload, headers=same_origin).status_code == 401
    assert c.get("/admin/articles").status_code == 401



def _article_payload(slug, **overrides):
    payload = {
        "slug": slug, "title": f"عنوان {slug}", "excerpt": f"خلاصه {slug}",
        "body": f"متن اصلی {slug}", "category": "فیزیک", "status": "published",
        "track": "olympiad", "field": "physics", "robots_index": True,
    }
    payload.update(overrides)
    return payload


def test_article_archive_is_paginated_filtered_and_exposes_only_public_summary():
    app.dependency_overrides[require_admin] = admin
    c = client()
    first = c.post("/admin/articles", json=_article_payload("archive-physics-one", title="Mechanics one"))
    second = c.post("/admin/articles", json=_article_payload("archive-physics-two", title="Mechanics two"))
    third = c.post("/admin/articles", json=_article_payload("archive-computer", title="Algorithms", category="کامپیوتر", field="computer"))
    draft = c.post("/admin/articles", json=_article_payload("archive-draft", status="draft", robots_index=False))
    assert all(response.status_code == 201 for response in (first, second, third, draft))

    page_one = c.get("/articles", params={"archive": "true", "limit": 2})
    assert page_one.status_code == 200
    payload = page_one.json()
    assert payload["total"] == 3 and payload["offset"] == 0 and payload["limit"] == 2
    assert len(payload["items"]) == 2
    assert {row["name"] for row in payload["categories"]} == {"فیزیک", "کامپیوتر"}
    assert all("id" not in row and "status" not in row and "focus_terms" not in row for row in payload["items"])
    page_two = c.get("/articles", params={"archive": "true", "limit": 2, "offset": 2})
    assert page_two.status_code == 200 and page_two.json()["total"] == 3 and len(page_two.json()["items"]) == 1
    physics = c.get("/articles", params={"archive": "true", "track": "olympiad", "field": "physics"}).json()
    assert physics["total"] == 2 and all(row["field"] == "physics" for row in physics["items"])
    search = c.get("/articles", params={"archive": "true", "q": "Algorithms"})
    assert search.status_code == 200 and search.json()["total"] == 1
    assert search.json()["items"][0]["slug"] == "archive-computer"
    legacy_array = c.get("/articles")
    assert legacy_array.status_code == 200 and isinstance(legacy_array.json(), list)
    assert len(legacy_array.json()) == 3
    assert all("id" not in row and "status" not in row for row in legacy_array.json())
    assert c.get("/articles/archive-draft").status_code == 404


def test_article_taxonomy_and_verified_author_are_validated_and_publicly_gated():
    app.dependency_overrides[require_admin] = admin
    c = client()
    invalid_payloads = [
        _article_payload("article-track-missing", field=None),
        _article_payload("article-field-missing", track=None),
        _article_payload("article-wrong-olympiad-field", track="olympiad", field="humanities"),
        _article_payload("article-wrong-konkur-field", track="konkur", field="physics"),
        _article_payload("article-author-without-name", author_verified=True, author_name=None),
        _article_payload("article-too-many-key-takeaways", key_takeaways=[f"نکته {index}" for index in range(9)]),
        _article_payload("article-long-key-takeaway", key_takeaways=["x" * 241]),
        _article_payload("article-empty-body", body="  "),
        _article_payload("article-empty-title", title="   "),
    ]
    for payload in invalid_payloads:
        response = c.post("/admin/articles", json=payload)
        assert response.status_code == 422, (payload, response.text)
    unverified = c.post("/admin/articles", json=_article_payload("article-unverified-author", author_name="نام ثبت‌شده اما تأییدنشده"))
    verified = c.post("/admin/articles", json=_article_payload("article-verified-author", author_name="نویسنده تأییدشده", author_verified=True))
    assert unverified.status_code == 201 and verified.status_code == 201
    assert c.get("/articles/article-unverified-author").json()["author_name"] is None
    assert c.get("/articles/article-verified-author").json()["author_name"] == "نویسنده تأییدشده"
    assert "author_verified" not in c.get("/articles/article-verified-author").json()


def test_article_publish_timestamp_update_and_publication_lifecycle():
    app.dependency_overrides[require_admin] = admin
    c = client()
    draft = _article_payload("article-publication-lifecycle", status="draft", robots_index=False)
    created = c.post("/admin/articles", json=draft)
    assert created.status_code == 201
    article_id = created.json()["id"]
    assert created.json()["published_at"] is None
    draft["status"] = "published"
    draft["robots_index"] = True
    published = c.put(f"/admin/articles/{article_id}", json=draft)
    assert published.status_code == 200
    first_published_at = published.json()["published_at"]
    assert first_published_at.endswith("Z")

    with TestingSession() as session:
        row = session.get(models.Article, article_id)
        row.updated_at = datetime(2020, 1, 1, tzinfo=timezone.utc)
        session.commit()
    draft["title"] = "عنوان ویرایش‌شده"
    draft["body"] = "بدنه ویرایش‌شده"
    updated = c.put(f"/admin/articles/{article_id}", json=draft)
    assert updated.status_code == 200
    assert updated.json()["published_at"] == first_published_at
    assert updated.json()["updated_at"].endswith("Z")
    assert updated.json()["updated_at"] > "2020-01-01T00:00:00Z"

    draft["status"] = "draft"
    draft["robots_index"] = False
    assert c.put(f"/admin/articles/{article_id}", json=draft).status_code == 200
    assert c.get("/articles/article-publication-lifecycle").status_code == 404
    assert c.get("/articles", params={"archive": "true"}).json()["total"] == 0
    draft["status"] = "published"
    draft["robots_index"] = True
    republished = c.put(f"/admin/articles/{article_id}", json=draft)
    assert republished.status_code == 200 and republished.json()["published_at"] == first_published_at
    assert c.get("/articles/article-publication-lifecycle").status_code == 200
    assert c.delete(f"/admin/articles/{article_id}").status_code == 200
    assert c.get("/articles/article-publication-lifecycle").status_code == 404
    assert c.get("/articles", params={"archive": "true"}).json()["total"] == 0


def test_related_articles_use_published_taxonomy_not_random_content():
    app.dependency_overrides[require_admin] = admin
    c = client()
    for payload in (
        _article_payload("related-physics-a"),
        _article_payload("related-physics-b"),
        _article_payload("related-computer", field="computer", category="فیزیک"),
        _article_payload("related-other-category", track=None, field=None, category="عمومی"),
        _article_payload("related-draft", status="draft", robots_index=False),
    ):
        response = c.post("/admin/articles", json=payload)
        assert response.status_code == 201, response.text
    related = c.get("/articles/related-physics-a/related")
    assert related.status_code == 200
    assert [row["slug"] for row in related.json()] == ["related-physics-b"]
    assert related.json()[0]["field"] == "physics"
    assert c.get("/articles/related-draft/related").status_code == 404
    assert c.get("/articles/related-physics-a/related?limit=99").status_code == 422


def test_external_image_urls_require_exact_https_host_allowlist(monkeypatch):
    app.dependency_overrides[require_admin] = admin
    monkeypatch.setenv("MEDIA_ALLOWED_EXTERNAL_HOSTS", "cdn.example.org")
    c = client()

    allowed = c.post(
        "/admin/pages",
        json={
            "slug": "allowlisted-media-fixture",
            "title": "Allowlisted media fixture",
            "content": "Temporary fixture content.",
            "image_url": "https://cdn.example.org/cover.webp",
            "image_alt": "تصویر نمونه مجاز",
            "og_image_url": "https://cdn.example.org/social.webp",
            "og_image_alt": "تصویر شبکه اجتماعی نمونه",
            "status": "draft",
        },
    )
    assert allowed.status_code == 201, allowed.text

    rejected_urls = [
        "http://cdn.example.org/cover.webp",
        "https://evil.example/cover.webp",
        "https://sub.cdn.example.org/cover.webp",
        "https://cdn.example.org:8443/cover.webp",
        "https://user@cdn.example.org/cover.webp",
    ]
    for index, image_url in enumerate(rejected_urls):
        response = c.post(
            "/admin/pages",
            json={
                "slug": f"blocked-media-fixture-{index}",
                "title": "Blocked media fixture",
                "content": "Temporary fixture content.",
                "image_url": image_url,
                "image_alt": "Alt text",
                "status": "draft",
            },
        )
        assert response.status_code == 422, (image_url, response.text)

    rejected_og = c.post(
        "/admin/pages",
        json={
            "slug": "blocked-og-media-fixture",
            "title": "Blocked social image fixture",
            "content": "Temporary fixture content.",
            "og_image_url": "https://evil.example/social.webp",
            "status": "draft",
        },
    )
    assert rejected_og.status_code == 422


def test_sitemap_follows_editorial_publication_redirects_and_noindex():
    app.dependency_overrides[require_admin] = admin
    c = client()

    def snapshot():
        result = c.get("/sitemap")
        assert result.status_code == 200 and result.headers["cache-control"] == "no-store"
        assert "noindex" in result.headers["x-robots-tag"]
        assert "PRIVATE_MARKER" not in result.text
        rows = result.json()["items"]
        assert all(set(row) == {"url", "last_modified"} for row in rows)
        return {row["url"]: row["last_modified"] for row in rows}

    assert snapshot() == {}
    for family, path, extra in [
        ("articles", "/blog", {"body": "PRIVATE_MARKER"}),
        ("pages", "/pages", {"content": "PRIVATE_MARKER"}),
        ("exams", "/exams", {"field": "physics", "description": "PRIVATE_MARKER"}),
    ]:
        data = {"slug": "life", "title": "Lifecycle", "status": "draft", **extra}
        draft = c.post("/admin/" + family, json=data)
        assert draft.status_code == 201, draft.text
        admin_path = f"/admin/{family}/{draft.json()['id']}"
        assert snapshot() == {}
        data.update(status="published", robots_index=True)
        assert c.put(admin_path, json=data).status_code == 200
        first = snapshot()
        assert first[path + "/life"].endswith("Z") and first == snapshot()
        assert (path in first) == (family != "pages")
        data.update(slug="updated", title="Updated")
        assert c.put(admin_path, json=data).status_code == 200
        assert path + "/life" not in snapshot()
        assert snapshot()[path + "/updated"] != first[path + "/life"]
        if family == "exams":
            for status in ("upcoming", "closed", "completed"):
                data.update(status=status)
                assert c.put(admin_path, json=data).status_code == 200
                assert path + "/updated" in snapshot()
        for state in (("published", False), ("draft", False), ("published", True)):
            data.update(status=state[0], robots_index=state[1])
            assert c.put(admin_path, json=data).status_code == 200
            assert (path + "/updated" in snapshot()) is state[1]
        assert c.delete(admin_path).status_code == 200
        assert snapshot() == {}

    # Re-using an existing redirect source must never advertise a 301.
    assert c.post("/admin/articles", json=_article_payload("life")).status_code == 201
    assert "/blog/life" not in snapshot()


def test_sitemap_cms_landing_overrides_do_not_create_standalone_aliases():
    app.dependency_overrides[require_admin] = admin
    c = client()
    for slug, path in [("home", "/"), ("about", "/about"), ("blog", "/blog"),
                       ("resources-konkur-experimental-sciences", "/resources/konkur/experimental_sciences")]:
        data = {"slug": slug, "title": "Landing", "sections": [{"type": "text", "body": "Fixture"}],
                "robots_index": False, "status": "published"}
        created = c.post("/admin/pages", json=data)
        assert created.status_code == 201, created.text
        route = f"/admin/pages/{created.json()['id']}"
        for indexable in (False, True):
            data.update(robots_index=indexable)
            assert c.put(route, json=data).status_code == 200
            feed = c.get("/sitemap").json()
            assert feed["items"] == []
            assert len(feed["overrides"]) == 1
            assert feed["overrides"][0]["url"] == path
            assert feed["overrides"][0]["indexable"] is indexable
        assert c.delete(route).status_code == 200
        assert c.get("/sitemap").json()["overrides"] == []


def test_article_answer_structure_is_optional_normalized_and_public():
    app.dependency_overrides[require_admin] = admin
    c = client()
    payload = _article_payload(
        "article-structured-answer",
        answer_summary="  پاسخ مستقیم مقاله  ",
        key_takeaways=["  نکته اول  ", "", "نکته دوم", "نکته اول"],
    )
    created = c.post("/admin/articles", json=payload)
    assert created.status_code == 201, created.text
    data = created.json()
    assert data["answer_summary"] == "پاسخ مستقیم مقاله"
    assert data["key_takeaways"] == ["نکته اول", "نکته دوم"]

    public = c.get("/articles/article-structured-answer")
    assert public.status_code == 200
    assert public.json()["answer_summary"] == "پاسخ مستقیم مقاله"
    assert public.json()["key_takeaways"] == ["نکته اول", "نکته دوم"]

    optional = c.post("/admin/articles", json=_article_payload("article-without-answer-fields"))
    assert optional.status_code == 201
    assert optional.json()["answer_summary"] is None
    assert optional.json()["key_takeaways"] == []
    optional_public = c.get("/articles/article-without-answer-fields")
    assert optional_public.status_code == 200
    assert optional_public.json()["answer_summary"] is None
    assert optional_public.json()["key_takeaways"] == []

    old_content_time = data["content_updated_at"]
    updated_payload = {**payload, "key_takeaways": ["نکته ویرایش‌شده"]}
    updated = c.put(f"/admin/articles/{data['id']}", json=updated_payload)
    assert updated.status_code == 200
    assert updated.json()["key_takeaways"] == ["نکته ویرایش‌شده"]
    assert updated.json()["content_updated_at"] > old_content_time


def test_article_sources_and_verified_reviewer_are_public_only_when_approved():
    app.dependency_overrides[require_admin] = admin
    c = client()
    payload = _article_payload(
        "article-evidence-metadata",
        author_name="نویسنده واقعی",
        author_verified=True,
        reviewer_name="بازبین تأییدشده",
        reviewer_verified=True,
        content_owner="مسئول داخلی",
        reviewed_at="2026-12-20T10:30:00Z",
        sources=[{
            "title": "راهنمای رسمی",
            "url": "https://example.org/reference",
            "publisher": "ناشر رسمی",
            "accessed_at": "2026-12-20",
        }],
    )
    created = c.post("/admin/articles", json=payload)
    assert created.status_code == 201, created.text
    article_id = created.json()["id"]
    assert created.json()["reviewer_verified"] is True
    assert created.json()["content_owner"] == "مسئول داخلی"
    assert created.json()["sources"][0]["title"] == "راهنمای رسمی"

    published_payload = {**payload, "status": "published", "robots_index": True}
    published = c.put(f"/admin/articles/{article_id}", json=published_payload)
    assert published.status_code == 200
    public = c.get("/articles/article-evidence-metadata")
    assert public.status_code == 200
    assert public.json()["author_name"] == "نویسنده واقعی"
    assert public.json()["reviewer_name"] == "بازبین تأییدشده"
    assert public.json()["sources"][0]["url"] == "https://example.org/reference"
    assert public.json()["reviewed_at"].endswith("Z")
    assert "content_owner" not in public.json()
    assert "reviewer_verified" not in public.json()

    revised_payload = {
        **published_payload,
        "sources": [{
            "title": "منبع جایگزین",
            "url": "https://example.org/updated-reference",
            "publisher": "ناشر جدید",
            "accessed_at": "2026-12-21",
        }],
    }
    revised = c.put(f"/admin/articles/{article_id}", json=revised_payload)
    assert revised.status_code == 200
    history = c.get(f"/admin/articles/{article_id}/revisions")
    assert history.status_code == 200 and len(history.json()) == 1
    assert history.json()[0]["editor_id"] == 1
    assert history.json()[0]["snapshot"]["sources"][0]["url"] == "https://example.org/reference"
    assert c.get("/admin/articles/999999/revisions").status_code == 404

    invalid_source = _article_payload(
        "article-invalid-source",
        sources=[{"title": "منبع نامعتبر", "url": "http://example.org"}],
    )
    assert c.post("/admin/articles", json=invalid_source).status_code == 422

    invalid_review = _article_payload(
        "article-unverified-review-date",
        reviewer_name="بازبین",
        reviewer_verified=False,
        reviewed_at="2026-12-20T10:30:00Z",
    )
    assert c.post("/admin/articles", json=invalid_review).status_code == 422
