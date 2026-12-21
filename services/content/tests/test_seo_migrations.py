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
                    text("SELECT published_at, updated_at, content_updated_at FROM articles WHERE slug = :slug"),
                    {"slug": slug},
                ).mappings().one()
                assert article_dates["published_at"] == article_dates["updated_at"]
                assert article_dates["content_updated_at"] == article_dates["published_at"]
            assert row["robots_index"] in (1, True)
            assert row["robots_follow"] in (1, True)
            terms = row["focus_terms"]
            assert (json.loads(terms) if isinstance(terms, str) else terms) == []

        legacy_exam = connection.execute(text(
            "SELECT track, field, published_at, content_updated_at FROM exams WHERE slug = 'legacy-exam'"
        )).mappings().one()
        assert legacy_exam["track"] == "olympiad"
        assert legacy_exam["field"] == "physics"
        assert legacy_exam["published_at"] is None
        assert legacy_exam["content_updated_at"] is None

        exam_columns = {row[1] for row in connection.execute(text("PRAGMA table_info(exams)"))}
        assert {"track", "field", "exam_type", "year", "session", "published_at", "content_updated_at"} <= exam_columns

        article_columns = {
            row[1] for row in connection.execute(text("PRAGMA table_info(articles)"))
        }
        assert {"track", "field", "author_name", "author_verified", "content_updated_at",
                "answer_summary", "key_takeaways"} <= article_columns
        article_answers = connection.execute(text(
            "SELECT answer_summary, key_takeaways FROM articles WHERE slug = 'legacy-article'"
        )).mappings().one()
        assert article_answers["answer_summary"] is None
        takeaways = article_answers["key_takeaways"]
        assert (json.loads(takeaways) if isinstance(takeaways, str) else takeaways) == []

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


def test_question_taxonomy_migration_preserves_existing_question_bank_rows(tmp_path, monkeypatch):
    database_url = f"sqlite:///{tmp_path / 'question-taxonomy-migration.db'}"
    monkeypatch.setenv("MIGRATION_DB_URL", database_url)
    service_dir = Path(__file__).resolve().parents[1]
    config = Config(str(service_dir / "alembic.ini"))
    config.set_main_option("script_location", str(service_dir / "alembic"))

    command.upgrade(config, "content_0010_exam_publication")
    engine = create_engine(database_url)
    with engine.begin() as connection:
        connection.execute(text(
            "INSERT INTO sample_questions "
            "(slug, title, prompt, track, field, topic, source_owner, status, updated_at) "
            "VALUES ('legacy-bank-question', 'Legacy question', 'Existing prompt', "
            "'olympiad', 'physics', 'mechanics', 'Legacy source', 'draft', "
            "'2026-01-01 00:00:00')"
        ))
        connection.execute(text(
            "INSERT INTO question_sets "
            "(slug, title, description, track, field, topic, status, updated_at) "
            "VALUES ('legacy-bank-set', 'Legacy set', 'Existing set description', "
            "'olympiad', 'physics', 'mechanics', 'draft', '2026-01-02 00:00:00')"
        ))
        question_id = connection.execute(text(
            "SELECT id FROM sample_questions WHERE slug = 'legacy-bank-question'"
        )).scalar_one()
        set_id = connection.execute(text(
            "SELECT id FROM question_sets WHERE slug = 'legacy-bank-set'"
        )).scalar_one()
        connection.execute(text(
            "INSERT INTO question_set_items (question_set_id, question_id, position) "
            "VALUES (:set_id, :question_id, 0)"
        ), {"set_id": set_id, "question_id": question_id})

    command.upgrade(config, "head")
    with engine.connect() as connection:
        question = connection.execute(text(
            "SELECT slug, title, prompt, track, field, topic, subject_id, topic_id, "
            "options, image_url, image_alt, image_caption, image_width, image_height, "
            "attachment_storage_key, attachment_name, attachment_size_bytes "
            "FROM sample_questions WHERE id = :id"
        ), {"id": question_id}).mappings().one()
        assert question["slug"] == "legacy-bank-question"
        assert question["title"] == "Legacy question"
        assert question["prompt"] == "Existing prompt"
        assert question["subject_id"] is None
        assert question["topic_id"] is None
        assert question["options"] is None
        assert question["image_url"] is None
        assert question["image_alt"] is None
        assert question["image_caption"] is None
        assert question["image_width"] is None
        assert question["image_height"] is None
        assert question["attachment_storage_key"] is None
        assert question["attachment_name"] is None
        assert question["attachment_size_bytes"] is None

        question_set = connection.execute(text(
            "SELECT slug, title, description, subject_id, topic_id, difficulty "
            "FROM question_sets WHERE id = :id"
        ), {"id": set_id}).mappings().one()
        assert question_set["slug"] == "legacy-bank-set"
        assert question_set["title"] == "Legacy set"
        assert question_set["description"] == "Existing set description"
        assert question_set["subject_id"] is None
        assert question_set["topic_id"] is None
        assert question_set["difficulty"] is None

        assert connection.execute(text(
            "SELECT COUNT(*) FROM question_set_items "
            "WHERE question_set_id = :set_id AND question_id = :question_id"
        ), {"set_id": set_id, "question_id": question_id}).scalar_one() == 1
        for table in ("question_subjects", "question_topics"):
            assert connection.execute(text(f"SELECT COUNT(*) FROM {table}")).scalar_one() == 0
    engine.dispose()
