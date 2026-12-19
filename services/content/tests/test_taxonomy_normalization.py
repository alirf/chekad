import os
os.environ.setdefault("DB_URL", "sqlite://")
os.environ.setdefault("MEDIA_ALLOWED_EXTERNAL_HOSTS", "cdn.example.org")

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


def client():
    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[require_admin] = lambda: {"id": 1}
    return TestClient(app)


def test_persian_arabic_category_titles_are_normalized_and_deduplicated():
    c = client()
    first = c.post("/admin/resource-categories", json={
        "slug": "physics", "title": "فیزیک", "track_scope": "olympiad", "field_scope": "physics",
    })
    assert first.status_code == 201
    assert first.json()["title"] == "فیزیک"

    duplicate = c.post("/admin/resource-categories", json={
        "slug": "physics-alt", "title": "فيزيك", "track_scope": "olympiad", "field_scope": "physics",
    })
    assert duplicate.status_code == 409


def test_half_space_variants_are_not_duplicate_topic_labels():
    c = client()
    first = c.post("/admin/resource-topics", json={
        "slug": "half-space", "title": "نیم‌فاصله",
        "track_scope": "olympiad", "field_scope": "physics",
    })
    assert first.status_code == 201
    duplicate = c.post("/admin/resource-topics", json={
        "slug": "half-space-alt", "title": "نیم فاصله",
        "track_scope": "olympiad", "field_scope": "physics",
    })
    assert duplicate.status_code == 409


def test_question_subjects_reject_arabic_persian_duplicate_titles():
    c = client()
    first = c.post("/admin/question-subjects", json={
        "track": "olympiad", "field": "physics", "slug": "mechanics", "title": "مکانیک",
    })
    assert first.status_code == 201
    duplicate = c.post("/admin/question-subjects", json={
        "track": "olympiad", "field": "physics", "slug": "mechanics-2", "title": "مكانيك",
    })
    assert duplicate.status_code == 409


def test_article_tags_are_normalized_and_deduplicated():
    c = client()
    response = c.post("/admin/articles", json={
        "slug": "normalized-tags", "title": "عنوان آزمایشی", "body": "",
        "tags": "فیزیک, فيزيك, نیم‌فاصله، نیم فاصله", "status": "draft",
    })
    assert response.status_code == 201, response.text
    assert response.json()["tags"] == "فیزیک, نیم‌فاصله"


def test_duplicate_question_topics_are_checked_within_parent_scope():
    c = client()
    subject = c.post("/admin/question-subjects", json={
        "track": "olympiad", "field": "physics", "slug": "mechanics", "title": "مکانیک",
    })
    assert subject.status_code == 201
    subject_id = subject.json()["id"]
    first = c.post("/admin/question-topics", json={
        "subject_id": subject_id, "slug": "motion", "title": "حرکت",
    })
    assert first.status_code == 201
    duplicate = c.post("/admin/question-topics", json={
        "subject_id": subject_id, "slug": "motion-2", "title": "حَرَکت",
    })
    assert duplicate.status_code == 409
