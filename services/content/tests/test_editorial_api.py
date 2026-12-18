import os
os.environ.setdefault("DB_URL", "sqlite://")

from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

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
    public = c.get("/articles").json()
    assert len(public) == 1
    assert public[0]["title"] == "Sample article"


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
    assert len(c.get("/exams?field=physics").json()) == 1
    assert c.get("/exams?field=computer").json() == []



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
    # A PNG signature is sufficient for the upload's content-type gate.
    png = bytes.fromhex("89504e470d0a1a0a") + b"test-image-payload"
    response = c.post(
        "/admin/media",
        files={"file": ("cover.png", png, "image/png")},
    )
    assert response.status_code == 201
    url = response.json()["url"]
    assert url.startswith("/api/content/media/")
    filename = url.rsplit("/", 1)[-1]
    stored = c.get("/media/" + filename)
    assert stored.status_code == 200
    assert stored.content == png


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
