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
            if table == "articles":
                article_dates = connection.execute(
                    text("SELECT published_at, updated_at FROM articles WHERE slug = :slug"),
                    {"slug": slug},
                ).mappings().one()
                assert article_dates["published_at"] == article_dates["updated_at"]
            assert row["robots_index"] in (1, True)
            assert row["robots_follow"] in (1, True)
            terms = row["focus_terms"]
            assert (json.loads(terms) if isinstance(terms, str) else terms) == []

        legacy_exam = connection.execute(text(
            "SELECT track, field, published_at FROM exams WHERE slug = 'legacy-exam'"
        )).mappings().one()
        assert legacy_exam["track"] == "olympiad"
        assert legacy_exam["field"] == "physics"
        assert legacy_exam["published_at"] is None

        exam_columns = {row[1] for row in connection.execute(text("PRAGMA table_info(exams)"))}
        assert {"track", "field", "exam_type", "year", "session", "published_at"} <= exam_columns

        article_columns = {
            row[1] for row in connection.execute(text("PRAGMA table_info(articles)"))
        }
        assert {"track", "field", "author_name", "author_verified"} <= article_columns

        inspector_tables = set(connection.execute(text(
            "SELECT name FROM sqlite_master WHERE type = 'table'"
        )).scalars())
        assert {"sample_questions", "question_sets", "question_set_items", "learning_resources"} <= inspector_tables
        for table in ("sample_questions", "question_sets", "question_set_items", "learning_resources"):
            assert connection.execute(text(f"SELECT COUNT(*) FROM {table}")).scalar_one() == 0

        resource_columns = {
            row[1] for row in connection.execute(text("PRAGMA table_info(learning_resources)"))
        }
        assert "publication_permission_status" in resource_columns
        connection.execute(text(
            "INSERT INTO learning_resources (slug, title, track, field) "
            "VALUES ('rights-default-check', 'Rights default check', 'olympiad', 'physics')"
        ))
        rights_default = connection.execute(text(
            "SELECT publication_permission_status, status FROM learning_resources "
            "WHERE slug = 'rights-default-check'"
        )).mappings().one()
        assert rights_default["publication_permission_status"] == "unknown"
        assert rights_default["status"] == "draft"

        connection.execute(text(
            "INSERT INTO sample_questions "
            "(slug, title, prompt, track, field, topic, source_owner) "
            "VALUES ('migration-check', 'Migration check', 'Test prompt', 'olympiad', 'physics', 'mechanics', 'Test owner')"
        ))
        new_question = connection.execute(text(
            "SELECT status, permission_status, robots_index, robots_follow, focus_terms "
            "FROM sample_questions WHERE slug = 'migration-check'"
        )).mappings().one()
        assert new_question["status"] == "draft"
        assert new_question["permission_status"] == "unknown"
        assert new_question["robots_index"] in (0, False)
        assert new_question["robots_follow"] in (1, True)
        terms = new_question["focus_terms"]
        assert (json.loads(terms) if isinstance(terms, str) else terms) == []
    engine.dispose()
