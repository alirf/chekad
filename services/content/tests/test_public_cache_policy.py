import os
os.environ.setdefault("DB_URL", "sqlite://")

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models
from app.db import Base, get_db
from app.main import app, require_admin
import app.cache_policy as cache_policy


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


def test_only_public_get_endpoints_receive_shared_cache_headers():
    c = client()
    public = c.get("/articles")
    assert public.status_code == 200
    assert public.headers["cache-control"] == "public, max-age=0, s-maxage=60, stale-while-revalidate=30"

    filtered = c.get("/articles?q=high-cardinality-search")
    assert filtered.status_code == 200
    assert filtered.headers["cache-control"] == "private, no-store, max-age=0"

    sitemap = c.get("/sitemap")
    assert sitemap.status_code == 200
    assert sitemap.headers["cache-control"] == "no-store"

    admin_response = c.get("/admin/pages")
    assert admin_response.status_code == 200
    assert admin_response.headers["cache-control"] == "private, no-store, max-age=0"


def test_successful_admin_write_triggers_tag_invalidation_after_response(monkeypatch):
    db = TestingSession()
    page = models.SitePage(slug="cache-test", title="Cache test", status="published")
    db.add(page)
    db.commit()
    page_id = page.id
    db.close()

    calls = []

    async def record_invalidation(settings, tags):
        calls.append((settings, tags))

    monkeypatch.setattr(cache_policy, "_notify_frontend", record_invalidation)
    response = client().delete(f"/admin/pages/{page_id}")
    assert response.status_code == 200
    assert len(calls) == 1
    assert "chekad:content:public" in calls[0][1]
    assert "chekad:content:cms-pages" in calls[0][1]


def test_question_archive_serialization_avoids_per_row_database_queries():
    db = TestingSession()
    db.add_all([
        models.SampleQuestion(
            slug=f"cache-question-{index}",
            title=f"Question {index}",
            prompt="A public question prompt",
            track="olympiad",
            field="physics",
            topic="mechanics",
            source_owner="Editorial source",
            status="published",
            permission_status="approved",
        )
        for index in range(3)
    ])
    db.commit()
    db.close()

    statements = []
    def count_query(_conn, _cursor, statement, _parameters, _context, _executemany):
        if statement.lstrip().upper().startswith(("SELECT", "WITH")):
            statements.append(statement)

    event.listen(engine, "before_cursor_execute", count_query)
    try:
        response = client().get("/questions?page=1&page_size=20")
    finally:
        event.remove(engine, "before_cursor_execute", count_query)

    assert response.status_code == 200, response.text
    assert len(response.json()["items"]) == 3
    assert len(statements) <= 5, f"unexpected per-row queries: {len(statements)}"


def test_question_taxonomy_loads_topics_in_one_bulk_query():
    db = TestingSession()
    subjects = [
        models.QuestionSubject(
            track="olympiad",
            field="physics",
            slug=f"subject-{index}",
            title=f"Subject {index}",
            status="active",
        )
        for index in range(3)
    ]
    db.add_all(subjects)
    db.flush()
    db.add_all([
        models.QuestionTopic(
            subject_id=subject.id,
            slug=f"topic-{subject.id}",
            title=f"Topic {subject.id}",
            status="active",
        )
        for subject in subjects
    ])
    db.commit()
    db.close()

    statements = []
    def count_query(_conn, _cursor, statement, _parameters, _context, _executemany):
        if statement.lstrip().upper().startswith(("SELECT", "WITH")):
            statements.append(statement)

    event.listen(engine, "before_cursor_execute", count_query)
    try:
        response = client().get("/question-taxonomy")
    finally:
        event.remove(engine, "before_cursor_execute", count_query)

    assert response.status_code == 200, response.text
    assert len(response.json()["subjects"]) == 3
    assert len(statements) <= 2, f"unexpected per-subject topic queries: {len(statements)}"


def test_people_media_metadata_is_loaded_for_all_owners_in_bulk():
    db = TestingSession()
    assets = []
    for index, owner_id in enumerate((71, 72), start=1):
        key = f"{index:032x}.png"
        asset = models.MediaAsset(
            storage_key=key,
            original_filename=f"person-{index}.png",
            display_name=f"Person {index}",
            mime_type="image/png",
            size_bytes=120,
            width=100,
            height=100,
            status="published",
        )
        db.add(asset)
        db.flush()
        db.add(models.MediaAssetReference(
            asset_id=asset.id,
            owner_type="mentor",
            owner_id=str(owner_id),
            purpose="avatar",
            alt_text=f"Mentor {owner_id}",
            is_public=True,
        ))
        assets.append(key)
    db.commit()
    db.close()

    statements = []
    def count_query(_conn, _cursor, statement, _parameters, _context, _executemany):
        if statement.lstrip().upper().startswith(("SELECT", "WITH")):
            statements.append(statement)

    event.listen(engine, "before_cursor_execute", count_query)
    try:
        query = "&".join([
            "owner_type=mentor",
            "owner_id=71",
            "owner_id=72",
            f"url=/api/content/media/{assets[0]}",
            f"url=/api/content/media/{assets[1]}",
        ])
        response = client().get("/media/metadata/owners?" + query)
    finally:
        event.remove(engine, "before_cursor_execute", count_query)

    assert response.status_code == 200, response.text
    assert response.json()["71"]
    assert response.json()["72"]
    assert len(statements) <= 3, f"unexpected per-owner media queries: {len(statements)}"


def test_resource_archive_serialization_uses_bounded_bulk_queries():
    db = TestingSession()
    db.add_all([
        models.LearningResource(
            slug=f"cache-resource-{index}",
            title=f"Resource {index}",
            description="Published public resource",
            track="olympiad",
            field="physics",
            resource_type="book",
            publication_permission_status="approved",
            permission_reference="https://rights.example.org/license/1",
            status="published",
            access_level="public",
        )
        for index in range(3)
    ])
    db.commit()
    db.close()

    statements = []
    def count_query(_conn, _cursor, statement, _parameters, _context, _executemany):
        if statement.lstrip().upper().startswith(("SELECT", "WITH")):
            statements.append(statement)

    event.listen(engine, "before_cursor_execute", count_query)
    try:
        response = client().get("/resources?page=1&page_size=20")
    finally:
        event.remove(engine, "before_cursor_execute", count_query)

    assert response.status_code == 200, response.text
    assert len(response.json()["items"]) == 3
    assert len(statements) <= 7, f"unexpected per-row queries: {len(statements)}"
