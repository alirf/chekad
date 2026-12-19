from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect


def test_public_profile_indexes_are_added_to_existing_tables(tmp_path, monkeypatch):
    database_url = f"sqlite:///{tmp_path / 'people-public-indexes.db'}"
    monkeypatch.setenv("MIGRATION_DB_URL", database_url)
    service_dir = Path(__file__).resolve().parents[1]
    config = Config(str(service_dir / "alembic.ini"))
    config.set_main_option("script_location", str(service_dir / "alembic"))

    command.upgrade(config, "people_0006_seo_metadata")
    command.upgrade(config, "head")
    engine = create_engine(database_url)
    indexes = {
        table: {item["name"] for item in inspect(engine).get_indexes(table)}
        for table in ("mentors", "tutors")
    }
    assert "ix_mentors_public_field_id" in indexes["mentors"]
    assert "ix_tutors_public_field_id" in indexes["tutors"]
    engine.dispose()
