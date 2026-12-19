import os
os.environ.setdefault("DB_URL", "sqlite://")

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, get_db
from app.main import app, require_admin
from app import models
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


def test_public_profile_search_is_short_shared_cache_and_admin_is_private():
    c = client()
    public = c.get("/mentors/search?offset=0&limit=12")
    assert public.status_code == 200
    assert public.headers["cache-control"] == "public, max-age=0, s-maxage=60, stale-while-revalidate=30"

    searched = c.get("/mentors/search?offset=0&limit=12&q=mentor-name")
    assert searched.status_code == 200
    assert searched.headers["cache-control"] == "private, no-store, max-age=0"

    admin_response = c.get("/admin/mentors")
    assert admin_response.status_code == 200
    assert admin_response.headers["cache-control"] == "private, no-store, max-age=0"


def test_successful_profile_delete_invalidates_people_cache(monkeypatch):
    db = TestingSession()
    mentor = models.Mentor(first_name="Test", last_name="Mentor", field="physics", status="active", is_public=True)
    db.add(mentor)
    db.commit()
    mentor_id = mentor.id
    db.close()

    calls = []

    async def record_invalidation(settings):
        calls.append(settings)

    monkeypatch.setattr(cache_policy, "_notify_frontend", record_invalidation)
    response = client().delete(f"/admin/mentors/{mentor_id}")
    assert response.status_code == 200
    assert len(calls) == 1
