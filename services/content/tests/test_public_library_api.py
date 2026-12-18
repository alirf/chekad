import os
os.environ.setdefault("DB_URL", "sqlite://")

from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, get_db
from app.main import app, require_admin


engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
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
    app.dependency_overrides[require_admin] = admin
    return TestClient(app)


def question_payload(**updates):
    payload = {
        "slug": "newton-second-law",
        "title": "قانون دوم نیوتن",
        "prompt": "رابطه نیروی خالص و شتاب را بیان کنید.",
        "track": "olympiad",
        "field": "physics",
        "topic": "mechanics",
        "difficulty": "intermediate",
        "question_type": "short_answer",
        "source_owner": "Chekad editorial team",
        "source_reference": "editorial-original",
        "permission_status": "unknown",
        "permission_note": "",
        "solution_explanation": "شتاب با نیروی خالص نسبت مستقیم دارد.",
        "solution_status": "draft",
        "status": "draft",
        "robots_index": False,
    }
    payload.update(updates)
    return payload


def test_question_bank_is_independent_from_online_exam_questions_and_rights_gated():
    c = client()
    exam = c.post(
        "/admin/exams",
        headers={"Origin": "http://testserver"},
        json={"slug": "physics-online", "title": "آزمون آنلاین فیزیک", "field": "physics", "status": "upcoming"},
    )
    assert exam.status_code == 201, exam.text
    online_question = c.post(
        f"/admin/exams/{exam.json()['id']}/questions",
        headers={"Origin": "http://testserver"},
        json={
            "position": 1,
            "question_type": "written",
            "prompt": "سؤال مخصوص آزمون آنلاین",
            "points": 2,
        },
    )
    assert online_question.status_code == 201, online_question.text

    draft = c.post("/admin/questions", json=question_payload())
    assert draft.status_code == 201, draft.text
    question_id = draft.json()["id"]
    assert c.get("/questions").json() == []
    assert c.get(f"/questions/{draft.json()['slug']}").status_code == 404

    # A question cannot be published merely by changing its editorial status.
    invalid_publish = question_payload(status="published")
    rejected = c.put(f"/admin/questions/{question_id}", json=invalid_publish)
    assert rejected.status_code == 422

    approved = question_payload(
        permission_status="approved",
        permission_note="مجوز کتبی ثبت‌شده در پرونده تحریریه",
        status="published",
        canonical_path="/questions/newton-second-law",
        robots_index=True,
        robots_follow=False,
        seo_title="قانون دوم نیوتن | چکاد",
        seo_description="شرح و تمرین قانون دوم نیوتن",
        og_title="تمرین قانون دوم نیوتن",
        og_description="یک سؤال تأییدشده برای تمرین مکانیک",
        og_image_url="https://cdn.example.org/question.webp",
        og_image_alt="تصویر آموزشی قانون دوم نیوتن",
        focus_terms=["قانون دوم نیوتن", "مکانیک"],
    )
    updated = c.put(f"/admin/questions/{question_id}", json=approved)
    assert updated.status_code == 200, updated.text

    public = c.get("/questions/newton-second-law")
    assert public.status_code == 200
    assert public.json()["prompt"] == "رابطه نیروی خالص و شتاب را بیان کنید."
    assert "solution_explanation" not in public.json()
    assert "permission_status" not in public.json()
    assert public.json()["canonical_path"] == "/questions/newton-second-law"
    assert public.json()["robots_follow"] is False
    assert public.json()["seo_title"] == "قانون دوم نیوتن | چکاد"
    assert public.json()["og_image_alt"] == "تصویر آموزشی قانون دوم نیوتن"
    assert "focus_terms" not in public.json()
    admin_question = c.get("/admin/questions").json()[0]
    assert admin_question["focus_terms"] == ["قانون دوم نیوتن", "مکانیک"]
    assert admin_question["og_image_url"] == "https://cdn.example.org/question.webp"
    assert c.get("/questions").json()[0]["slug"] == "newton-second-law"

    approved["solution_status"] = "published"
    released_solution = c.put(f"/admin/questions/{question_id}", json=approved)
    assert released_solution.status_code == 200, released_solution.text
    assert c.get("/questions/newton-second-law").json()["solution_explanation"] == "شتاب با نیروی خالص نسبت مستقیم دارد."

    # The online-exam question remains in its own table and is never listed here.
    assert c.get("/questions").json() == [c.get("/questions/newton-second-law").json()]

    revoked = question_payload(permission_status="revoked", status="draft")
    assert c.put(f"/admin/questions/{question_id}", json=revoked).status_code == 200
    assert c.get("/questions/newton-second-law").status_code == 404


def test_question_set_requires_all_linked_questions_to_remain_public():
    c = client()
    question = c.post(
        "/admin/questions",
        json=question_payload(
            permission_status="approved",
            permission_note="مدرک مجوز در پرونده سؤال",
            status="published",
            canonical_path="/questions/newton-second-law",
        ),
    )
    assert question.status_code == 201, question.text
    question_id = question.json()["id"]
    set_payload = {
        "slug": "mechanics-practice",
        "title": "تمرین مکانیک",
        "description": "مجموعه‌ای از سؤال‌های تأییدشده مکانیک",
        "track": "olympiad",
        "field": "physics",
        "topic": "mechanics",
        "question_ids": [question_id],
        "permission_status": "approved",
        "permission_note": "مجوز مجموعه در پرونده تحریریه ثبت شده است.",
        "status": "published",
        "canonical_path": "/question-sets/mechanics-practice",
        "robots_index": True,
        "robots_follow": False,
        "seo_title": "تمرین مکانیک | چکاد",
        "seo_description": "مجموعه سؤال‌های مکانیک",
        "og_title": "تمرین مکانیک",
        "og_description": "مجموعه سؤال‌های تأییدشده",
        "og_image_url": "https://cdn.example.org/mechanics-set.webp",
        "og_image_alt": "تصویر مجموعه تمرین مکانیک",
        "focus_terms": ["مکانیک"],
    }
    created = c.post("/admin/question-sets", json=set_payload)
    assert created.status_code == 201, created.text
    public = c.get("/question-sets/mechanics-practice")
    assert public.status_code == 200
    assert len(public.json()["questions"]) == 1
    assert "question_ids" not in public.json()
    assert c.get("/question-sets").json()[0]["slug"] == "mechanics-practice"

    revoked = question_payload(permission_status="revoked", status="draft")
    assert c.put(f"/admin/questions/{question_id}", json=revoked).status_code == 200
    assert c.get("/question-sets/mechanics-practice").status_code == 404
    assert c.get("/question-sets").json() == []


def test_published_resource_requires_documented_rights_and_pdf_is_attachment_only(tmp_path, monkeypatch):
    import app.main as content_main

    monkeypatch.setattr(content_main, "MEDIA_DIR", tmp_path)
    c = client()
    missing_evidence = c.post(
        "/admin/resources",
        json={
            "slug": "open-mechanics-book",
            "title": "کتاب مبانی مکانیک",
            "track": "olympiad",
            "field": "physics",
            "resource_type": "book",
            "publication_permission_status": "approved",
            "status": "published",
        },
    )
    assert missing_evidence.status_code == 422

    created = c.post(
        "/admin/resources",
        json={
            "slug": "mechanics-pdf",
            "title": "جزوه مکانیک",
            "description": "یک منبع PDF آزمایشی",
            "track": "olympiad",
            "field": "physics",
            "resource_type": "pdf",
            "author": "گروه علمی چکاد",
            "publication_permission_status": "unknown",
            "status": "draft",
        },
    )
    assert created.status_code == 201, created.text
    resource_id = created.json()["id"]

    # A PDF cannot be published before the file has been attached.
    not_yet = c.put(
        f"/admin/resources/{resource_id}",
        json={
            **{
                "slug": "mechanics-pdf", "title": "جزوه مکانیک",
                "description": "یک منبع PDF آزمایشی", "track": "olympiad",
                "field": "physics", "resource_type": "pdf",
                "author": "گروه علمی چکاد", "publication_permission_status": "approved",
                "permission_reference": "https://rights.example.org/license/42",
                "permission_note": "مجوز برای انتشار همین فایل دریافت شده است.",
                "status": "published", "canonical_path": "/resources/olympiad/physics/items/mechanics-pdf",
                "robots_index": True,
            }
        },
    )
    assert not_yet.status_code == 422

    valid_pdf = b"%PDF-1.4\n% test fixture\n1 0 obj<<>>endobj\n%%EOF\n"
    uploaded = c.put(
        f"/admin/resources/{resource_id}/pdf",
        files={"file": ("mechanics.pdf", valid_pdf, "application/pdf")},
    )
    assert uploaded.status_code == 200, uploaded.text

    publish_payload = {
        "slug": "mechanics-pdf",
        "title": "جزوه مکانیک",
        "description": "یک منبع PDF آزمایشی",
        "track": "olympiad",
        "field": "physics",
        "resource_type": "pdf",
        "author": "گروه علمی چکاد",
        "publication_permission_status": "approved",
        "permission_reference": "https://rights.example.org/license/42",
        "permission_note": "مجوز برای انتشار همین فایل دریافت شده است.",
        "status": "published",
        "canonical_path": "/resources/olympiad/physics/items/mechanics-pdf",
        "robots_index": True,
        "robots_follow": False,
        "seo_title": "جزوه مکانیک | چکاد",
        "seo_description": "PDF آموزشی مکانیک با مجوز انتشار ثبت‌شده",
        "og_title": "جزوه مکانیک",
        "og_description": "منبع PDF آموزشی",
        "og_image_url": "https://cdn.example.org/mechanics-pdf.webp",
        "og_image_alt": "جلد جزوه مکانیک",
        "focus_terms": ["جزوه مکانیک"],
    }
    published = c.put(f"/admin/resources/{resource_id}", json=publish_payload)
    assert published.status_code == 200, published.text

    public = c.get("/resources/olympiad/physics/items/mechanics-pdf")
    assert public.status_code == 200
    assert public.json()["download_url"] == "/api/content/resources/mechanics-pdf/download"
    assert "publication_permission_status" not in public.json()
    assert "permission_reference" not in public.json()
    assert public.json()["seo_title"] == "جزوه مکانیک | چکاد"
    assert public.json()["robots_follow"] is False
    assert public.json()["og_image_alt"] == "جلد جزوه مکانیک"
    assert "focus_terms" not in public.json()
    admin_resource = c.get("/admin/resources").json()[0]
    assert admin_resource["publication_permission_status"] == "approved"
    assert admin_resource["focus_terms"] == ["جزوه مکانیک"]

    download = c.get("/resources/mechanics-pdf/download")
    assert download.status_code == 200
    assert download.headers["content-type"].startswith("application/pdf")
    assert "attachment" in download.headers.get("content-disposition", "")
    assert download.headers["x-robots-tag"] == "noindex, nofollow"
    assert download.content == valid_pdf

    revoked_payload = dict(publish_payload)
    revoked_payload.update({"publication_permission_status": "revoked", "status": "draft", "robots_index": False})
    revoked = c.put(f"/admin/resources/{resource_id}", json=revoked_payload)
    assert revoked.status_code == 200
    assert c.get("/resources/olympiad/physics/items/mechanics-pdf").status_code == 404
    assert c.get("/resources/mechanics-pdf/download").status_code == 404


def test_resource_taxonomy_and_admin_routes_are_validated():
    c = client()
    invalid = c.post(
        "/admin/resources",
        json={
            "slug": "invalid-resource",
            "title": "Invalid taxonomy",
            "track": "olympiad",
            "field": "humanities",
            "resource_type": "book",
            "publication_permission_status": "unknown",
            "status": "draft",
        },
    )
    assert invalid.status_code == 422
    assert c.get("/admin/resources").status_code == 200
    assert c.get("/admin/questions").status_code == 200
    assert c.get("/admin/question-sets").status_code == 200
