from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect


def test_public_read_indexes_are_added_without_changing_content_schema(tmp_path, monkeypatch):
    database_url = f"sqlite:///{tmp_path / 'content-public-indexes.db'}"
    monkeypatch.setenv("MIGRATION_DB_URL", database_url)
    service_dir = Path(__file__).resolve().parents[1]
    config = Config(str(service_dir / "alembic.ini"))
    config.set_main_option("script_location", str(service_dir / "alembic"))

    command.upgrade(config, "content_0017_media_focal_point")
    command.upgrade(config, "head")
    engine = create_engine(database_url)
    indexes = {
        table: {item["name"] for item in inspect(engine).get_indexes(table)}
        for table in ("sample_questions", "question_sets", "learning_resources")
    }
    assert "ix_sample_questions_public_order" in indexes["sample_questions"]
    assert "ix_question_sets_public_order" in indexes["question_sets"]
    assert "ix_learning_resources_public_order" in indexes["learning_resources"]
    engine.dispose()
