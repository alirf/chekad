import os
os.environ.setdefault("DB_URL", "sqlite://")
os.environ.setdefault("MEDIA_ALLOWED_EXTERNAL_HOSTS", "cdn.example.org")
os.environ.setdefault("MEDIA_ALLOWED_EXTERNAL_HOSTS", "cdn.example.org")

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
    feed = c.get("/sitemap")
    assert "/resources/olympiad/physics/items/mechanics-pdf" in {item["url"] for item in feed.json()["items"]}
    assert "/download" not in feed.text and "permission_reference" not in feed.text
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
    assert "mechanics-pdf" not in c.get("/sitemap").text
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


def test_question_taxonomy_filters_media_options_and_solution_privacy(tmp_path, monkeypatch):
    import app.main as content_main

    monkeypatch.setattr(content_main, "MEDIA_DIR", tmp_path)
    c = client()
    subject_response = c.post(
        "/admin/question-subjects",
        json={
            "track": "olympiad",
            "field": "physics",
            "slug": "mechanics",
            "title": "مکانیک",
            "status": "active",
            "sort_order": 10,
        },
    )
    assert subject_response.status_code == 201, subject_response.text
    subject = subject_response.json()
    topic_response = c.post(
        "/admin/question-topics",
        json={
            "subject_id": subject["id"],
            "slug": "kinematics",
            "title": "سینماتیک",
            "status": "active",
            "sort_order": 1,
        },
    )
    assert topic_response.status_code == 201, topic_response.text
    topic = topic_response.json()
    subtopic_response = c.post(
        "/admin/question-topics",
        json={
            "subject_id": subject["id"],
            "parent_topic_id": topic["id"],
            "slug": "uniform-motion",
            "title": "حرکت یکنواخت",
            "status": "active",
        },
    )
    assert subtopic_response.status_code == 201, subtopic_response.text
    invalid_depth = c.post(
        "/admin/question-topics",
        json={
            "subject_id": subject["id"],
            "parent_topic_id": subtopic_response.json()["id"],
            "slug": "too-deep",
            "title": "سطح نامعتبر",
            "status": "active",
        },
    )
    assert invalid_depth.status_code == 422

    question = question_payload(
        subject_id=subject["id"],
        topic_id=topic["id"],
        topic="سینماتیک",
        question_type="multiple_choice",
        options=["شتاب", "سرعت"],
        image_url="/api/content/media/0123456789abcdef0123456789abcdef.webp",
        image_alt="نمودار آموزشی حرکت",
        image_caption="نمای شماتیک حرکت",
        image_width=1280,
        image_height=720,
        permission_status="approved",
        permission_note="مجوز انتشار سؤال در پرونده تحریریه ثبت شده است.",
        status="published",
        canonical_path="/questions/kinematics-sample",
        robots_index=True,
        solution_explanation="این توضیح تا زمان انتشار راه‌حل نباید عمومی باشد.",
        solution_status="draft",
    )
    question["slug"] = "kinematics-sample"
    created = c.post("/admin/questions", json=question)
    assert created.status_code == 201, created.text
    question_id = created.json()["id"]

    invalid_attachment = c.put(
        f"/admin/questions/{question_id}/attachment",
        files={"file": ("notes.txt", b"not a PDF", "text/plain")},
    )
    assert invalid_attachment.status_code == 415
    invalid_pdf = c.put(
        f"/admin/questions/{question_id}/attachment",
        files={"file": ("broken.pdf", b"not a PDF", "application/pdf")},
    )
    assert invalid_pdf.status_code == 415

    valid_pdf = b"%PDF-1.4\\n% test fixture\\n1 0 obj<<>>endobj\\n%%EOF\\n"
    uploaded_attachment = c.put(
        f"/admin/questions/{question_id}/attachment",
        files={"file": ("تمرین-سینماتیک.pdf", valid_pdf, "application/pdf")},
    )
    assert uploaded_attachment.status_code == 200, uploaded_attachment.text
    assert uploaded_attachment.json()["attachment_name"] == "تمرین-سینماتیک.pdf"
    assert uploaded_attachment.json()["attachment_size_bytes"] == len(valid_pdf)
    assert uploaded_attachment.json()["attachment_url"] == "/api/content/questions/kinematics-sample/attachment"

    public_attachment_question = c.get("/questions/kinematics-sample")
    assert public_attachment_question.status_code == 200
    assert public_attachment_question.json()["attachment_url"] == "/api/content/questions/kinematics-sample/attachment"
    assert "attachment_storage_key" not in public_attachment_question.json()

    attachment_download = c.get("/questions/kinematics-sample/attachment")
    assert attachment_download.status_code == 200
    assert attachment_download.headers["content-type"].startswith("application/pdf")
    assert "attachment" in attachment_download.headers.get("content-disposition", "")
    assert attachment_download.headers["x-robots-tag"] == "noindex, nofollow"
    assert attachment_download.headers["x-content-type-options"] == "nosniff"
    assert attachment_download.content == valid_pdf

    hidden_from_index = question_payload(
        slug="kinematics-noindex",
        title="سؤال منتشرشده بدون ایندکس",
        subject_id=subject["id"],
        topic_id=topic["id"],
        topic="سینماتیک",
        permission_status="approved",
        permission_note="مجوز انتشار این سؤال ثبت شده است.",
        status="published",
        canonical_path="/questions/kinematics-noindex",
        robots_index=False,
    )
    hidden_created = c.post("/admin/questions", json=hidden_from_index)
    assert hidden_created.status_code == 201, hidden_created.text

    public_taxonomy = c.get("/question-taxonomy").json()
    assert public_taxonomy["subjects"][0]["title"] == "مکانیک"
    assert [item["title"] for item in public_taxonomy["subjects"][0]["topics"]] == [
        "سینماتیک",
        "حرکت یکنواخت",
    ]

    filtered = c.get(
        "/questions",
        params={
            "track": "olympiad",
            "field": "physics",
            "subject_id": subject["id"],
            "topic_id": topic["id"],
            "difficulty": "intermediate",
            "question_type": "multiple_choice",
            "page": 1,
            "page_size": 1,
        },
    )
    assert filtered.status_code == 200, filtered.text
    assert filtered.json()["total"] == 1
    assert filtered.json()["page"] == 1
    assert len(filtered.json()["items"]) == 1
    public = filtered.json()["items"][0]
    assert public["subject_title"] == "مکانیک"
    assert public["topic_title"] == "سینماتیک"
    assert public["options"] == ["شتاب", "سرعت"]
    assert public["image_url"] == question["image_url"]
    assert public["image_alt"] == "نمودار آموزشی حرکت"
    assert public["image_caption"] == "نمای شماتیک حرکت"
    assert public["image_width"] == 1280
    assert public["image_height"] == 720
    assert "solution_explanation" not in public
    assert "permission_status" not in public
    assert "permission_note" not in public
    assert "solution_status" not in public
    assert "correct_answer" not in public

    question_sitemap = c.get("/questions/sitemap")
    assert question_sitemap.status_code == 200, question_sitemap.text
    assert question_sitemap.json()["total"] == 2
    assert question_sitemap.json()["items"] == [
        {"url": "/questions/kinematics-sample", "last_modified": question_sitemap.json()["items"][0]["last_modified"]}
    ]
    assert all(item["url"] != "/questions/kinematics-noindex" for item in question_sitemap.json()["items"])

    mismatched_topic = c.post(
        "/admin/questions",
        json={
            **question,
            "slug": "invalid-taxonomy-question",
            "topic_id": subtopic_response.json()["id"],
            "subject_id": subject["id"] + 999,
            "canonical_path": "/questions/invalid-taxonomy-question",
        },
    )
    assert mismatched_topic.status_code == 422

    question_set = {
        "slug": "kinematics-set",
        "title": "مجموعه سینماتیک",
        "description": "مجموعه‌ای با سؤال‌های طبقه‌بندی‌شده",
        "track": "olympiad",
        "field": "physics",
        "subject_id": subject["id"],
        "topic_id": topic["id"],
        "topic": "سینماتیک",
        "difficulty": "intermediate",
        "question_ids": [question_id],
        "permission_status": "approved",
        "permission_note": "مجوز انتشار مجموعه ثبت شده است.",
        "status": "published",
        "canonical_path": "/question-sets/kinematics-set",
        "robots_index": True,
    }
    created_set = c.post("/admin/question-sets", json=question_set)
    assert created_set.status_code == 201, created_set.text
    paginated_set = c.get("/question-sets/kinematics-set?page=1&page_size=1")
    assert paginated_set.status_code == 200, paginated_set.text
    assert paginated_set.json()["pagination"]["total"] == 1
    assert len(paginated_set.json()["questions"]) == 1
    assert "question_ids" not in paginated_set.json()
    assert "permission_note" not in paginated_set.json()

    paginated_archive = c.get("/question-sets?page=1&page_size=20")
    assert paginated_archive.status_code == 200, paginated_archive.text
    assert len(paginated_archive.json()["items"]) == 1
    assert "questions" not in paginated_archive.json()["items"][0]

    question_set_sitemap = c.get("/question-sets/sitemap")
    assert question_set_sitemap.status_code == 200, question_set_sitemap.text
    assert question_set_sitemap.json()["total"] == 1
    assert [item["url"] for item in question_set_sitemap.json()["items"]] == [
        "/question-sets/kinematics-set"
    ]

    inactive = dict(
        track="olympiad",
        field="physics",
        slug="mechanics",
        title="مکانیک",
        status="inactive",
        sort_order=10,
    )
    updated_subject = c.put(f"/admin/question-subjects/{subject['id']}", json=inactive)
    assert updated_subject.status_code == 200, updated_subject.text
    assert c.get("/questions/kinematics-sample").status_code == 404
    assert c.get("/question-taxonomy").json()["subjects"] == []
    assert c.get("/question-sets/kinematics-set").status_code == 404
    assert c.get("/questions/kinematics-sample/attachment").status_code == 404
    assert c.get("/questions/sitemap").json() == {"total": 0, "items": []}
    assert c.get("/question-sets/sitemap").json() == {"total": 0, "items": []}
    removed_attachment = c.delete(f"/admin/questions/{question_id}/attachment")
    assert removed_attachment.status_code == 200, removed_attachment.text
    assert removed_attachment.json() == {"deleted": True}


def test_question_subject_and_topic_references_cannot_be_deleted_while_in_use():
    c = client()
    subject = c.post(
        "/admin/question-subjects",
        json={
            "track": "olympiad", "field": "computer", "slug": "algorithms",
            "title": "الگوریتم", "status": "active",
        },
    )
    assert subject.status_code == 201, subject.text
    topic = c.post(
        "/admin/question-topics",
        json={"subject_id": subject.json()["id"], "slug": "graphs", "title": "گراف"},
    )
    assert topic.status_code == 201, topic.text
    payload = question_payload(
        slug="graph-theory-sample",
        title="نمونه نظریه گراف",
        track="olympiad",
        field="computer",
        subject_id=subject.json()["id"],
        topic_id=topic.json()["id"],
    )
    created = c.post("/admin/questions", json=payload)
    assert created.status_code == 201, created.text
    assert c.delete(f"/admin/question-topics/{topic.json()['id']}").status_code == 409
    assert c.delete(f"/admin/question-subjects/{subject.json()['id']}").status_code == 409



def test_resource_categories_are_scoped_hierarchical_and_protect_references():
    c = client()
    root = c.post(
        "/admin/resource-categories",
        json={"slug": "olympiad-library", "title": "منابع المپیاد", "track_scope": "olympiad", "field_scope": None},
    )
    assert root.status_code == 201, root.text
    duplicate_root = c.post(
        "/admin/resource-categories",
        json={"slug": "olympiad-library", "title": "منابع تکراری", "track_scope": "olympiad", "field_scope": None},
    )
    assert duplicate_root.status_code == 409

    physics = c.post(
        "/admin/resource-categories",
        json={"parent_id": root.json()["id"], "slug": "physics", "title": "فیزیک", "track_scope": "olympiad", "field_scope": "physics"},
    )
    assert physics.status_code == 201, physics.text
    child = c.post(
        "/admin/resource-categories",
        json={"parent_id": physics.json()["id"], "slug": "past-exams", "title": "آزمون‌های سال‌های قبل", "track_scope": "olympiad", "field_scope": "physics"},
    )
    assert child.status_code == 201, child.text
    deactivate_parent = c.put(
        f"/admin/resource-categories/{root.json()['id']}",
        json={"slug": "olympiad-library", "title": "منابع المپیاد", "track_scope": "olympiad", "field_scope": None, "status": "inactive"},
    )
    assert deactivate_parent.status_code == 409
    cycle = c.put(
        f"/admin/resource-categories/{physics.json()['id']}",
        json={"parent_id": child.json()["id"], "slug": "physics", "title": "فیزیک", "track_scope": "olympiad", "field_scope": "physics"},
    )
    assert cycle.status_code == 422

    wrong_scope = c.post(
        "/admin/resources",
        json={
            "slug": "wrong-category-resource", "title": "منبع نامعتبر", "track": "konkur", "field": "mathematics",
            "category_id": child.json()["id"], "status": "draft", "robots_index": False,
        },
    )
    assert wrong_scope.status_code == 422

    resource = c.post(
        "/admin/resources",
        json={
            "slug": "physics-past-paper", "title": "دفترچه آزمون فیزیک", "track": "olympiad", "field": "physics",
            "category_id": child.json()["id"], "resource_kind": "past_exam", "year": 1404, "stage": "مرحله اول",
            "status": "draft", "robots_index": False,
        },
    )
    assert resource.status_code == 201, resource.text
    assert resource.json()["resource_kind"] == "past_exam"
    assert c.delete(f"/admin/resource-categories/{child.json()['id']}").status_code == 409
    incompatible_scope = c.put(
        f"/admin/resource-categories/{root.json()['id']}",
        json={"slug": "olympiad-library", "title": "منابع", "track_scope": "konkur", "field_scope": None},
    )
    assert incompatible_scope.status_code == 409

    root_resource = c.post(
        "/admin/resources",
        json={
            "slug": "general-olympiad-resource", "title": "منبع عمومی المپیاد", "track": "olympiad", "field": "computer",
            "category_id": root.json()["id"], "resource_kind": "handout",
            "publication_permission_status": "approved", "permission_note": "مجوز انتشار مستند شده است.",
            "status": "published", "robots_index": False,
        },
    )
    assert root_resource.status_code == 201, root_resource.text
    public_categories = c.get("/resource-categories?track=olympiad&field=computer")
    assert public_categories.status_code == 200
    assert [item["id"] for item in public_categories.json()] == [root.json()["id"]]
    assert public_categories.json()[0]["resource_count"] == 1
    assert c.get("/admin/resource-categories").status_code == 200



def test_resource_listing_supports_track_level_filters_search_and_server_pagination():
    c = client()
    for slug, title, kind, year in [
        ("physics-archive-a", "آزمون فیزیک مرحله اول", "past_exam", 1403),
        ("physics-archive-b", "آزمون فیزیک مرحله دوم", "past_exam", 1404),
    ]:
        created = c.post(
            "/admin/resources",
            json={
                "slug": slug, "title": title, "description": "آرشیو آزمون فیزیک",
                "track": "olympiad", "field": "physics", "resource_kind": kind,
                "year": year, "stage": "مرحله اول",
                "publication_permission_status": "approved",
                "permission_note": "مجوز انتشار مستند شده است.",
                "status": "published", "robots_index": True,
            },
        )
        assert created.status_code == 201, created.text

    track_page = c.get("/resources", params={"track": "olympiad", "page": 1, "page_size": 1})
    assert track_page.status_code == 200, track_page.text
    assert track_page.json()["pagination"]["total"] == 2
    assert len(track_page.json()["items"]) == 1

    filtered = c.get(
        "/resources",
        params={"track": "olympiad", "field": "physics", "resource_kind": "past_exam", "year": 1404, "q": "مرحله دوم", "page": 1, "page_size": 10},
    )
    assert filtered.status_code == 200, filtered.text
    assert filtered.json()["pagination"]["total"] == 1
    assert filtered.json()["items"][0]["slug"] == "physics-archive-b"

    invalid_track = c.get("/resources", params={"track": "physics"})
    assert invalid_track.status_code == 422



def test_resource_supports_multiple_permission_gated_attachments(tmp_path, monkeypatch):
    import app.main as content_main

    monkeypatch.setattr(content_main, "MEDIA_DIR", tmp_path)
    c = client()
    resource = c.post(
        "/admin/resources",
        json={
            "slug": "archive-exam-1404", "title": "آزمون آرشیوی فیزیک",
            "track": "olympiad", "field": "physics", "resource_kind": "past_exam",
            "year": 1404, "stage": "مرحله اول", "status": "draft", "robots_index": False,
        },
    )
    assert resource.status_code == 201, resource.text
    resource_id = resource.json()["id"]

    wrong_mime = c.post(
        f"/admin/resources/{resource_id}/attachments",
        data={"display_title": "فایل نامعتبر"},
        files={"file": ("notes.txt", b"not a pdf", "text/plain")},
    )
    assert wrong_mime.status_code == 415
    bad_signature = c.post(
        f"/admin/resources/{resource_id}/attachments",
        data={"display_title": "PDF نامعتبر"},
        files={"file": ("broken.pdf", b"not really a pdf", "application/pdf")},
    )
    assert bad_signature.status_code == 415

    booklet = c.post(
        f"/admin/resources/{resource_id}/attachments",
        data={
            "display_title": "دفترچه سؤال", "attachment_kind": "booklet",
            "status": "published", "publication_permission_status": "approved",
            "permission_note": "مجوز دفترچه در پرونده آزمون ثبت شده است.",
            "pdf_title": "دفترچه آزمون فیزیک",
            "pdf_author": "کمیته علمی",
            "pdf_subject": "المپیاد فیزیک",
            "pdf_keywords": "physics,olympiad,exam",
            "pdf_language": "fa",
        },
        files={"file": ("booklet.pdf", b"%PDF-1.4\\nbooklet\\n%%EOF\\n", "application/pdf")},
    )
    assert booklet.status_code == 201, booklet.text
    answer = c.post(
        f"/admin/resources/{resource_id}/attachments",
        data={
            "display_title": "پاسخ‌نامه کلیدی", "attachment_kind": "answer_key",
            "status": "published", "publication_permission_status": "approved",
            "permission_reference": "https://rights.example.org/archive/answer-key",
        },
        files={"file": ("answer.pdf", b"%PDF-1.4\\nanswer\\n%%EOF\\n", "application/pdf")},
    )
    assert answer.status_code == 201, answer.text

    draft = c.post(
        f"/admin/resources/{resource_id}/attachments",
        data={"display_title": "ضمیمه پیش‌نویس", "attachment_kind": "solution"},
        files={"file": ("draft.pdf", b"%PDF-1.4\\ndraft\\n%%EOF\\n", "application/pdf")},
    )
    assert draft.status_code == 201, draft.text
    assert len(c.get(f"/admin/resources/{resource_id}/attachments").json()) == 3
    admin_download = c.get(f"/admin/resources/{resource_id}/attachments/{draft.json()['id']}/download")
    assert admin_download.status_code == 200
    assert admin_download.headers["x-robots-tag"] == "noindex, nofollow"
    assert c.get(f"/resources/olympiad/physics/items/archive-exam-1404/attachments/{draft.json()['id']}/download").status_code == 404

    invalid_publish = c.put(
        f"/admin/resources/{resource_id}/attachments/{draft.json()['id']}",
        json={
            "display_title": "ضمیمه پیش‌نویس", "description": "", "attachment_kind": "solution",
            "sort_order": 0, "status": "published", "publication_permission_status": "unknown",
        },
    )
    assert invalid_publish.status_code == 422

    published = c.put(
        f"/admin/resources/{resource_id}",
        json={
            "slug": "archive-exam-1404", "title": "آزمون آرشیوی فیزیک",
            "track": "olympiad", "field": "physics", "resource_kind": "past_exam",
            "year": 1404, "stage": "مرحله اول", "status": "published",
            "publication_permission_status": "approved",
            "permission_note": "مجوز انتشار مجموعه آزمون در پرونده ثبت شده است.",
            "robots_index": True,
            "canonical_path": "/resources/olympiad/physics/items/archive-exam-1404",
        },
    )
    assert published.status_code == 200, published.text
    public = c.get("/resources/olympiad/physics/items/archive-exam-1404")
    assert public.status_code == 200
    feed = c.get("/sitemap")
    assert "/resources/olympiad/physics/items/archive-exam-1404" in {item["url"] for item in feed.json()["items"]}
    assert "/attachments/" not in feed.text and "/download" not in feed.text
    assert [item["attachment_kind"] for item in public.json()["attachments"]] == ["booklet", "answer_key"]
    assert public.json()["attachments"][0]["pdf_title"] == "دفترچه آزمون فیزیک"
    assert public.json()["attachments"][0]["pdf_keywords"] == ["physics", "olympiad", "exam"]
    assert "storage_key" not in public.json()["attachments"][0]

    for item in public.json()["attachments"]:
        download = c.get(item["download_url"])
        assert download.status_code == 200
        assert download.headers["x-robots-tag"] == "noindex, nofollow"
        assert download.headers["x-content-type-options"] == "nosniff"
    assert c.get(f"/resources/olympiad/physics/items/archive-exam-1404/attachments/{draft.json()['id']}/download").status_code == 404

    revoked = {
        "slug": "archive-exam-1404", "title": "آزمون آرشیوی فیزیک",
        "track": "olympiad", "field": "physics", "resource_kind": "past_exam",
        "year": 1404, "stage": "مرحله اول", "status": "draft",
        "publication_permission_status": "revoked", "permission_note": "مجوز لغو شد.",
        "robots_index": False,
    }
    assert c.put(f"/admin/resources/{resource_id}", json=revoked).status_code == 200
    assert c.get(public.json()["attachments"][0]["download_url"]).status_code == 404

    deleted = c.delete(f"/admin/resources/{resource_id}/attachments/{answer.json()['id']}")
    assert deleted.status_code == 200
    assert deleted.json() == {"deleted": True}

    resource_deleted = c.delete(f"/admin/resources/{resource_id}")
    assert resource_deleted.status_code == 200
    assert list((tmp_path / "resources" / "attachments").glob("*.pdf")) == []



def test_resource_topics_multi_category_access_level_and_advanced_filters():
    c = client()
    root_category = c.post(
        "/admin/resource-categories",
        json={"slug": "physics-library", "title": "منابع فیزیک", "track_scope": "olympiad", "field_scope": None},
    )
    assert root_category.status_code == 201, root_category.text
    leaf_category = c.post(
        "/admin/resource-categories",
        json={"slug": "mechanics", "title": "مکانیک", "track_scope": "olympiad", "field_scope": "physics", "parent_id": root_category.json()["id"]},
    )
    assert leaf_category.status_code == 201, leaf_category.text

    root_topic = c.post(
        "/admin/resource-topics",
        json={"slug": "physics", "title": "فیزیک", "track_scope": "olympiad", "field_scope": None},
    )
    assert root_topic.status_code == 201, root_topic.text
    mechanics_topic = c.post(
        "/admin/resource-topics",
        json={"slug": "classical-mechanics", "title": "مکانیک کلاسیک", "track_scope": "olympiad", "field_scope": "physics", "parent_topic_id": root_topic.json()["id"]},
    )
    assert mechanics_topic.status_code == 201, mechanics_topic.text

    public_resource = c.post(
        "/admin/resources",
        json={
            "slug": "classical-mechanics-book", "title": "کتاب مکانیک کلاسیک",
            "description": "منبع پیشرفته برای مکانیک", "track": "olympiad", "field": "physics",
            "category_ids": [root_category.json()["id"], leaf_category.json()["id"]],
            "topic_ids": [mechanics_topic.json()["id"]],
            "resource_kind": "book", "level": "advanced", "audience": "high_school",
            "round": "first", "exam_organization": "کمیته ملی المپیاد", "access_level": "public", "source_reference": "https://publisher.example.org/book",
            "license_name": "مجوز ناشر", "source_owner": "مالک اثر نمونه", "author": "نویسنده نمونه", "publisher": "ناشر نمونه",
            "language": "fa", "publication_permission_status": "approved",
            "permission_note": "مجوز انتشار مستند شده است.", "status": "published", "robots_index": True,
        },
    )
    assert public_resource.status_code == 201, public_resource.text
    assert public_resource.json()["category_ids"] == [root_category.json()["id"], leaf_category.json()["id"]]
    assert public_resource.json()["topic_ids"] == [mechanics_topic.json()["id"]]
    assert public_resource.json()["source_owner"] == "مالک اثر نمونه"

    related_resource = c.post(
        "/admin/resources",
        json={
            "slug": "classical-mechanics-handout", "title": "جزوه مکانیک کلاسیک",
            "description": "جزوه مرتبط با مکانیک کلاسیک", "track": "olympiad", "field": "physics",
            "category_ids": [leaf_category.json()["id"]], "topic_ids": [mechanics_topic.json()["id"]],
            "resource_kind": "handout", "access_level": "public",
            "publication_permission_status": "approved", "permission_note": "مجوز ثبت شده است.",
            "status": "published", "robots_index": True,
        },
    )
    assert related_resource.status_code == 201, related_resource.text

    restricted = c.post(
        "/admin/resources",
        json={
            "slug": "restricted-mechanics-notes", "title": "جزوه محدود مکانیک",
            "track": "olympiad", "field": "physics", "resource_kind": "handout",
            "access_level": "restricted", "publication_permission_status": "approved",
            "permission_note": "دسترسی محدود طبق قرارداد.", "status": "published", "robots_index": False,
        },
    )
    assert restricted.status_code == 201, restricted.text

    topics = c.get("/resource-topics?track=olympiad&field=physics")
    assert topics.status_code == 200
    assert {item["id"] for item in topics.json()} == {root_topic.json()["id"], mechanics_topic.json()["id"]}
    assert next(item for item in topics.json() if item["id"] == root_topic.json()["id"])["resource_count"] == 2

    filtered = c.get(
        "/resources",
        params={
            "track": "olympiad", "field": "physics", "topic_id": mechanics_topic.json()["id"],
            "level": "advanced", "audience": "high_school", "round": "first",
            "language": "fa", "author": "نویسنده", "publisher": "ناشر",
            "exam_organization": "کمیته ملی",
            "page": 1, "page_size": 10,
        },
    )
    assert filtered.status_code == 200, filtered.text
    assert [item["slug"] for item in filtered.json()["items"]] == ["classical-mechanics-book"]
    detail = c.get("/resources/olympiad/physics/items/classical-mechanics-book")
    assert detail.status_code == 200
    assert [item["slug"] for item in detail.json()["related_resources"]] == ["classical-mechanics-handout"]
    assert c.get("/resources/olympiad/physics/items/restricted-mechanics-notes").status_code == 404

    category_items = c.get("/resource-categories?track=olympiad&field=physics")
    assert category_items.status_code == 200
    assert next(item for item in category_items.json() if item["id"] == root_category.json()["id"])["resource_count"] == 2

    category_slug_update = c.put(
        f"/admin/resource-categories/{leaf_category.json()['id']}",
        json={"slug": "mechanics-library", "title": "کتابخانه مکانیک", "track_scope": "olympiad", "field_scope": "physics", "parent_id": root_category.json()["id"]},
    )
    assert category_slug_update.status_code == 200, category_slug_update.text
    category_redirect = c.get(
        "/redirects/resolve",
        params={"path": "/resources/olympiad/physics/categories/physics-library/mechanics"},
    )
    assert category_redirect.status_code == 200
    assert category_redirect.json()["target_path"] == "/resources/olympiad/physics/categories/physics-library/mechanics-library"

    resource_slug_update = c.put(
        f"/admin/resources/{public_resource.json()['id']}",
        json={
            "slug": "classical-mechanics-reference", "title": "کتاب مرجع مکانیک کلاسیک",
            "description": "منبع پیشرفته برای مکانیک", "track": "olympiad", "field": "physics",
            "category_ids": [root_category.json()["id"], leaf_category.json()["id"]],
            "topic_ids": [mechanics_topic.json()["id"]], "resource_kind": "book",
            "level": "advanced", "audience": "high_school", "round": "first",
            "access_level": "public", "source_reference": "https://publisher.example.org/book",
            "source_owner": "مالک اثر نمونه", "license_name": "مجوز ناشر",
            "author": "نویسنده نمونه", "publisher": "ناشر نمونه", "language": "fa",
            "publication_permission_status": "approved", "permission_note": "مجوز انتشار مستند شده است.",
            "status": "published", "robots_index": True,
        },
    )
    assert resource_slug_update.status_code == 200, resource_slug_update.text
    resource_redirect = c.get(
        "/redirects/resolve",
        params={"path": "/resources/olympiad/physics/items/classical-mechanics-book"},
    )
    assert resource_redirect.status_code == 200
    assert resource_redirect.json()["target_path"] == "/resources/olympiad/physics/items/classical-mechanics-reference"

    topic_in_use = c.put(
        f"/admin/resource-topics/{mechanics_topic.json()['id']}",
        json={"slug": "classical-mechanics", "title": "مکانیک کلاسیک", "track_scope": "olympiad", "field_scope": "physics", "parent_topic_id": root_topic.json()["id"], "status": "inactive"},
    )
    assert topic_in_use.status_code == 409
    assert c.delete(f"/admin/resource-topics/{mechanics_topic.json()['id']}").status_code == 409


def test_sitemap_requires_three_members_for_indexable_sets_and_tracks_revocation():
    c = client()
    approval = dict(permission_status="approved", permission_note="Test only", status="published", robots_index=True)
    ids = []
    for i in range(3):
        data = question_payload(slug=f"member-{i}", **approval)
        result = c.post("/admin/questions", json=data)
        assert result.status_code == 201, result.text
        ids.append(result.json()["id"])
    for size in (1, 3):
        group = dict(slug=f"set-{size}", title="Test", track="olympiad", field="physics", question_ids=ids[:size], **approval)
        result = c.post("/admin/question-sets", json=group)
        assert result.status_code == 201, result.text
    plan = c.get("/question-sets/sitemap?min_questions=3").json()
    assert plan["total"] == 2
    assert [row["url"] for row in plan["items"]] == ["/question-sets/set-3"]
    assert c.get("/question-sets/sitemap").json()["total"] == 2
    data.update(robots_index=False, permission_status="revoked", status="archived")
    assert c.put(f"/admin/questions/{ids[-1]}", json=data).status_code == 200
    assert c.get("/questions/sitemap").json()["total"] == 2
    assert c.get("/question-sets/sitemap?min_questions=3").json() == {"total": 1, "items": []}


def test_resource_sitemap_uses_real_scope_permissions_and_direct_membership():
    c = client()
    def paths():
        response = c.get("/sitemap")
        assert response.status_code == 200
        assert "PRIVATE_MARKER" not in response.text and "/download" not in response.text
        return {row["url"] for row in response.json()["items"]}

    parent = None
    for slug in ("first", "child"):
        result = c.post("/admin/resource-categories", json={
            "slug": slug, "title": slug, "description": "Test", "robots_index": True, "parent_id": parent,
        })
        assert result.status_code == 201, result.text
        parent = result.json()["id"]
    assert paths() == set()
    for track, field in [("olympiad", "physics"), ("olympiad", "computer"), ("konkur", "mathematics"),
                         ("konkur", "humanities"), ("konkur", "experimental_sciences")]:
        scope = f"/resources/{track}/{field}"
        data = dict(slug=field.replace("_", "-"), title="Test", description="Test", category_ids=[parent],
                    status="published", publication_permission_status="approved", permission_note="PRIVATE_MARKER",
                    track=track, field=field, resource_kind="past_exam", robots_index=False, access_level="restricted")
        response = c.post("/admin/resources", json=data)
        assert response.status_code == 201, response.text
        route = f"/admin/resources/{response.json()['id']}"
        assert not paths()
        data.update(robots_index=True, access_level="public")
        assert c.put(route, json=data).status_code == 200
        item = scope + "/items/" + data["slug"]
        assert paths() == {"/resources", "/resources/" + track, scope, scope + "/past-exams",
                           scope + "/categories/first/child", item}
        assert c.get(item).status_code == 200
        data.update(robots_index=False)
        assert c.put(route, json=data).status_code == 200
        assert item not in paths()
        data.update(status="draft", publication_permission_status="revoked")
        assert c.put(route, json=data).status_code == 200
        assert not paths()


def test_public_question_pagination_is_bounded_stable_and_returns_empty_out_of_range():
    app.dependency_overrides[require_admin] = admin
    c = client()
    common = {
        "track": "olympiad",
        "field": "physics",
        "permission_status": "approved",
        "permission_note": "test fixture permission",
        "status": "published",
        "robots_index": True,
    }
    created = []
    for slug, title in (("phase14-first", "نیم‌فاصله در فیزیک"), ("phase14-second", "فِيزيك و حرکت")):
        response = c.post("/admin/questions", json=question_payload(
            **common, slug=slug, title=title, prompt="پرسش آزمایشی برای قرارداد صفحه‌بندی.",
            source_reference=slug,
        ))
        assert response.status_code == 201, response.text
        created.append(response.json())

    first_page = c.get("/questions?page=1&page_size=1")
    second_page = c.get("/questions?page=2&page_size=1")
    assert first_page.status_code == 200
    assert second_page.status_code == 200
    assert first_page.json()["total"] == 2
    assert second_page.json()["total"] == 2
    assert first_page.json()["items"][0]["id"] > second_page.json()["items"][0]["id"]
    assert first_page.json()["pages"] == 2

    outside = c.get("/questions?page=3&page_size=1")
    assert outside.status_code == 200
    assert outside.json()["items"] == []
    assert outside.json()["total"] == 2

    assert c.get("/questions?page=5002&page_size=20").status_code == 422
    assert c.get("/questions?page=1&page_size=101").status_code == 422


def test_public_question_search_matches_arabic_persian_and_half_space_variants():
    app.dependency_overrides[require_admin] = admin
    c = client()
    response = c.post("/admin/questions", json=question_payload(
        slug="phase14-search-normalization",
        title="نیم‌فاصله در فیزیک",
        prompt="متن تست برای جست‌وجوی نرمال‌شده.",
        source_reference="phase14-search-normalization",
        permission_status="approved",
        permission_note="test fixture permission",
        status="published",
        robots_index=True,
    ))
    assert response.status_code == 201, response.text
    half_space = c.get("/questions", params={"q": "نيم فاصله", "page": 1, "page_size": 20})
    arabic_letters = c.get("/questions", params={"q": "فِيزيك", "page": 1, "page_size": 20})
    assert half_space.status_code == 200, half_space.text
    assert arabic_letters.status_code == 200, arabic_letters.text
    assert half_space.json()["total"] == 1
    assert arabic_letters.json()["total"] == 1
    assert half_space.json()["items"][0]["slug"] == "phase14-search-normalization"

def test_shared_content_types_publish_and_expose_seo_sitemaps_for_all_five_track_field_pairs():
    c = client()
    valid_pairs = (
        ("olympiad", "physics"),
        ("olympiad", "computer"),
        ("konkur", "humanities"),
        ("konkur", "mathematics"),
        ("konkur", "experimental_sciences"),
    )

    def global_paths():
        response = c.get("/sitemap")
        assert response.status_code == 200, response.text
        assert response.headers["cache-control"] == "no-store"
        assert "SEO_MATRIX_PRIVATE_PERMISSION" not in response.text
        return {item["url"] for item in response.json()["items"]}

    for track, field in valid_pairs:
        field_slug = field.replace("_", "-")
        article_slug = f"seo-matrix-article-{field_slug}"
        exam_slug = f"seo-matrix-exam-{field_slug}"
        resource_slug = f"seo-matrix-resource-{field_slug}"
        question_set_slug = f"seo-matrix-set-{field_slug}"

        article_payload = {
            "slug": article_slug,
            "title": f"SEO matrix article {track} {field}",
            "excerpt": "Temporary automated SEO integration fixture.",
            "body": "Temporary article body for the automated taxonomy regression test.",
            "track": track,
            "field": field,
            "status": "draft",
            "robots_index": False,
            "canonical_path": f"/blog/{article_slug}",
            "seo_title": f"SEO matrix article title {field}",
            "seo_description": f"SEO matrix article description {field}",
            "og_title": f"SEO matrix article OG {field}",
            "og_description": f"SEO matrix article social description {field}",
        }
        created_article = c.post("/admin/articles", json=article_payload)
        assert created_article.status_code == 201, created_article.text
        article_id = created_article.json()["id"]
        assert c.get(f"/articles/{article_slug}").status_code == 404
        assert f"/blog/{article_slug}" not in global_paths()

        published_article = {**article_payload, "status": "published", "robots_index": True}
        updated_article = c.put(f"/admin/articles/{article_id}", json=published_article)
        assert updated_article.status_code == 200, updated_article.text
        public_article = c.get(f"/articles/{article_slug}")
        assert public_article.status_code == 200, public_article.text
        assert public_article.json()["track"] == track
        assert public_article.json()["field"] == field
        assert public_article.json()["seo_title"] == published_article["seo_title"]
        assert public_article.json()["canonical_path"] == published_article["canonical_path"]
        assert f"/blog/{article_slug}" in global_paths()

        exam_payload = {
            "slug": exam_slug,
            "title": f"SEO matrix exam {track} {field}",
            "description": "Temporary automated SEO integration fixture.",
            "track": track,
            "field": field,
            "status": "draft",
            "robots_index": False,
            "canonical_path": f"/exams/{exam_slug}",
            "seo_title": f"SEO matrix exam title {field}",
            "seo_description": f"SEO matrix exam description {field}",
            "og_title": f"SEO matrix exam OG {field}",
            "og_description": f"SEO matrix exam social description {field}",
        }
        created_exam = c.post("/admin/exams", json=exam_payload)
        assert created_exam.status_code == 201, created_exam.text
        exam_id = created_exam.json()["id"]
        assert c.get(f"/exams/{exam_slug}").status_code == 404
        assert f"/exams/{exam_slug}" not in global_paths()

        published_exam = {**exam_payload, "status": "upcoming", "robots_index": True}
        updated_exam = c.put(f"/admin/exams/{exam_id}", json=published_exam)
        assert updated_exam.status_code == 200, updated_exam.text
        public_exam = c.get(f"/exams/{exam_slug}")
        assert public_exam.status_code == 200, public_exam.text
        assert public_exam.json()["track"] == track
        assert public_exam.json()["field"] == field
        assert public_exam.json()["seo_title"] == published_exam["seo_title"]
        assert public_exam.json()["canonical_path"] == published_exam["canonical_path"]
        assert f"/exams/{exam_slug}" in global_paths()

        published_question_ids = []
        question_slugs = []
        for index in range(3):
            question_slug = f"seo-matrix-question-{field_slug}-{index + 1}"
            question_payload_data = question_payload(
                slug=question_slug,
                title=f"SEO matrix question {field} {index + 1}",
                prompt=f"Temporary question fixture {index + 1} for {track}/{field}.",
                track=track,
                field=field,
                status="draft",
                permission_status="unknown",
                permission_note=None,
                robots_index=False,
                canonical_path=f"/questions/{question_slug}",
                source_reference=question_slug,
                seo_title=f"SEO matrix question title {field} {index + 1}",
                seo_description=f"SEO matrix question description {field} {index + 1}",
                og_title=f"SEO matrix question OG {field} {index + 1}",
                og_description=f"SEO matrix question social description {field} {index + 1}",
            )
            created_question = c.post("/admin/questions", json=question_payload_data)
            assert created_question.status_code == 201, created_question.text
            question_id = created_question.json()["id"]
            assert c.get(f"/questions/{question_slug}").status_code == 404

            published_question = {
                **question_payload_data,
                "status": "published",
                "permission_status": "approved",
                "permission_note": "SEO_MATRIX_PRIVATE_PERMISSION test-only evidence",
                "robots_index": True,
            }
            updated_question = c.put(f"/admin/questions/{question_id}", json=published_question)
            assert updated_question.status_code == 200, updated_question.text
            public_question = c.get(f"/questions/{question_slug}")
            assert public_question.status_code == 200, public_question.text
            assert public_question.json()["track"] == track
            assert public_question.json()["field"] == field
            assert public_question.json()["seo_title"] == published_question["seo_title"]
            assert public_question.json()["canonical_path"] == published_question["canonical_path"]
            assert "permission_note" not in public_question.json()
            assert "solution_explanation" not in public_question.json()
            published_question_ids.append(question_id)
            question_slugs.append(question_slug)

        set_payload = {
            "slug": question_set_slug,
            "title": f"SEO matrix question set {track} {field}",
            "description": "Temporary question-set fixture for the automated SEO regression test.",
            "track": track,
            "field": field,
            "question_ids": published_question_ids,
            "permission_status": "unknown",
            "status": "draft",
            "robots_index": False,
            "canonical_path": f"/question-sets/{question_set_slug}",
            "seo_title": f"SEO matrix question-set title {field}",
            "seo_description": f"SEO matrix question-set description {field}",
            "og_title": f"SEO matrix question-set OG {field}",
            "og_description": f"SEO matrix question-set social description {field}",
        }
        created_set = c.post("/admin/question-sets", json=set_payload)
        assert created_set.status_code == 201, created_set.text
        set_id = created_set.json()["id"]
        assert c.get(f"/question-sets/{question_set_slug}").status_code == 404
        assert f"/question-sets/{question_set_slug}" not in {
            item["url"] for item in c.get("/question-sets/sitemap?min_questions=1").json()["items"]
        }

        published_set = {
            **set_payload,
            "permission_status": "approved",
            "permission_note": "SEO_MATRIX_PRIVATE_PERMISSION test-only evidence",
            "status": "published",
            "robots_index": True,
        }
        updated_set = c.put(f"/admin/question-sets/{set_id}", json=published_set)
        assert updated_set.status_code == 200, updated_set.text
        public_set = c.get(f"/question-sets/{question_set_slug}")
        assert public_set.status_code == 200, public_set.text
        assert public_set.json()["track"] == track
        assert public_set.json()["field"] == field
        assert len(public_set.json()["questions"]) == 3
        assert public_set.json()["seo_title"] == published_set["seo_title"]
        assert public_set.json()["canonical_path"] == published_set["canonical_path"]
        assert "question_ids" not in public_set.json()
        set_sitemap = c.get("/question-sets/sitemap?min_questions=1")
        assert set_sitemap.status_code == 200
        assert f"/question-sets/{question_set_slug}" in {item["url"] for item in set_sitemap.json()["items"]}

        question_sitemap = c.get("/questions/sitemap")
        assert question_sitemap.status_code == 200
        question_sitemap_urls = {item["url"] for item in question_sitemap.json()["items"]}
        assert set(f"/questions/{slug}" for slug in question_slugs).issubset(question_sitemap_urls)

        resource_payload = {
            "slug": resource_slug,
            "title": f"SEO matrix resource {track} {field}",
            "description": "Temporary book fixture for the automated SEO regression test.",
            "track": track,
            "field": field,
            "resource_kind": "book",
            "resource_type": "book",
            "author": "SEO regression fixture author",
            "publisher": "SEO regression fixture publisher",
            "publication_year": 2025,
            "publication_permission_status": "unknown",
            "status": "draft",
            "access_level": "restricted",
            "robots_index": False,
            "canonical_path": f"/resources/{track}/{field}/items/{resource_slug}",
            "seo_title": f"SEO matrix resource title {field}",
            "seo_description": f"SEO matrix resource description {field}",
            "og_title": f"SEO matrix resource OG {field}",
            "og_description": f"SEO matrix resource social description {field}",
        }
        created_resource = c.post("/admin/resources", json=resource_payload)
        assert created_resource.status_code == 201, created_resource.text
        resource_id = created_resource.json()["id"]
        resource_path = resource_payload["canonical_path"]
        assert c.get(resource_path).status_code == 404
        assert resource_path not in global_paths()

        published_resource = {
            **resource_payload,
            "publication_permission_status": "approved",
            "permission_note": "SEO_MATRIX_PRIVATE_PERMISSION test-only evidence",
            "status": "published",
            "access_level": "public",
            "robots_index": True,
        }
        updated_resource = c.put(f"/admin/resources/{resource_id}", json=published_resource)
        assert updated_resource.status_code == 200, updated_resource.text
        public_resource = c.get(resource_path)
        assert public_resource.status_code == 200, public_resource.text
        assert public_resource.json()["track"] == track
        assert public_resource.json()["field"] == field
        assert public_resource.json()["seo_title"] == published_resource["seo_title"]
        assert public_resource.json()["canonical_path"] == resource_path
        assert resource_path in global_paths()

