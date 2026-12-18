import os

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text


def test_media_migration_adds_registry_without_changing_existing_content(tmp_path, monkeypatch):
    database_url = f"sqlite:///{tmp_path / 'media-registry.db'}"
    monkeypatch.setenv("MIGRATION_DB_URL", database_url)
    service_dir = __import__("pathlib").Path(__file__).resolve().parents[1]
    config = Config(str(service_dir / "alembic.ini"))
    config.set_main_option("script_location", str(service_dir / "alembic"))

    command.upgrade(config, "content_0015_resource_source_owner")
    engine = create_engine(database_url)
    with engine.begin() as connection:
        connection.execute(text(
            "INSERT INTO articles (slug, title, cover_image_url, cover_image_alt, status, updated_at) "
            "VALUES ('legacy-media-check', 'Legacy media content', "
            "'/api/content/media/0123456789abcdef0123456789abcdef.jpg', "
            "'Existing image alternative', 'published', '2026-01-01 00:00:00')"
        ))

    command.upgrade(config, "head")
    with engine.connect() as connection:
        row = connection.execute(text(
            "SELECT title, cover_image_url, cover_image_alt, status FROM articles WHERE slug = 'legacy-media-check'"
        )).mappings().one()
        assert row["title"] == "Legacy media content"
        assert row["cover_image_url"].endswith("0123456789abcdef0123456789abcdef.jpg")
        assert row["cover_image_alt"] == "Existing image alternative"
        assert row["status"] == "published"

        for table in ("media_assets", "media_asset_variants", "media_asset_references"):
            assert connection.execute(text(f"SELECT COUNT(*) FROM {table}")).scalar_one() == 0
        columns = {row[1] for row in connection.execute(text("PRAGMA table_info(media_assets)"))}
        assert {"storage_key", "mime_type", "size_bytes", "width", "height", "alt_text", "caption", "is_decorative", "focal_x", "focal_y", "status"} <= columns
    engine.dispose()
