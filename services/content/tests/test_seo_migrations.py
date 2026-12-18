import json
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text


def test_seo_migration_keeps_legacy_content_and_preserves_indexability(tmp_path, monkeypatch):
    database_url = f"sqlite:///{tmp_path / 'content-seo-migration.db'}"
    monkeypatch.setenv("MIGRATION_DB_URL", database_url)
    service_dir = Path(__file__).resolve().parents[1]
    config = Config(str(service_dir / "alembic.ini"))
    config.set_main_option("script_location", str(service_dir / "alembic"))

    command.upgrade(config, "content_0006_url_redirects")
    engine = create_engine(database_url)
    with engine.begin() as connection:
        connection.execute(text(
            "INSERT INTO site_pages (slug, title, status, updated_at) "
            "VALUES ('legacy-page', 'Legacy page', 'published', '2026-01-01 00:00:00')"
        ))
        connection.execute(text(
            "INSERT INTO articles (slug, title, status, updated_at) "
            "VALUES ('legacy-article', 'Legacy article', 'published', '2026-01-01 00:00:00')"
        ))
        connection.execute(text(
            "INSERT INTO exams (slug, title, field, status, updated_at) "
            "VALUES ('legacy-exam', 'Legacy exam', 'physics', 'upcoming', '2026-01-01 00:00:00')"
        ))

    command.upgrade(config, "head")
    with engine.connect() as connection:
        for table, slug in (
            ("site_pages", "legacy-page"),
            ("articles", "legacy-article"),
            ("exams", "legacy-exam"),
        ):
            row = connection.execute(
                text(f"SELECT title, robots_index, robots_follow, focus_terms FROM {table} WHERE slug = :slug"),
                {"slug": slug},
            ).mappings().one()
            assert row["title"].startswith("Legacy")
            assert row["robots_index"] in (1, True)
            assert row["robots_follow"] in (1, True)
            terms = row["focus_terms"]
            assert (json.loads(terms) if isinstance(terms, str) else terms) == []
    engine.dispose()
