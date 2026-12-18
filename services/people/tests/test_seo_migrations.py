from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text


def test_seo_migration_keeps_existing_people_profiles(tmp_path, monkeypatch):
    database_url = f"sqlite:///{tmp_path / 'people-seo-migration.db'}"
    monkeypatch.setenv("MIGRATION_DB_URL", database_url)
    service_dir = Path(__file__).resolve().parents[1]
    config = Config(str(service_dir / "alembic.ini"))
    config.set_main_option("script_location", str(service_dir / "alembic"))

    command.upgrade(config, "people_0005")
    engine = create_engine(database_url)
    with engine.begin() as connection:
        connection.execute(text(
            "INSERT INTO mentors (first_name, last_name, capacity, current_load, status, is_public, created_at, updated_at) "
            "VALUES ('Legacy', 'Mentor', 3, 0, 'active', TRUE, '2026-01-01 00:00:00', '2026-01-01 00:00:00')"
        ))
        connection.execute(text(
            "INSERT INTO tutors (first_name, last_name, field, capacity, current_load, status, is_public, created_at, updated_at) "
            "VALUES ('Legacy', 'Tutor', 'physics', 5, 0, 'active', TRUE, '2026-01-01 00:00:00', '2026-01-01 00:00:00')"
        ))

    command.upgrade(config, "head")
    with engine.connect() as connection:
        mentor = connection.execute(text("SELECT first_name, robots_index, robots_follow FROM mentors")).mappings().one()
        tutor = connection.execute(text("SELECT first_name, robots_index, robots_follow FROM tutors")).mappings().one()
        assert mentor["first_name"] == "Legacy"
        assert mentor["robots_index"] in (0, False)
        assert mentor["robots_follow"] in (1, True)
        assert tutor["first_name"] == "Legacy"
        assert tutor["robots_index"] in (1, True)
        assert tutor["robots_follow"] in (1, True)
    engine.dispose()
