from io import BytesIO
import os
os.environ.setdefault("DB_URL", "sqlite://")

from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import main as content_main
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


def admin():
    return {"id": 42}


def client():
    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[require_admin] = admin
    return TestClient(app)


def service_path(url):
    return url.removeprefix("/api/content")


def image_bytes(fmt="PNG", size=(1800, 900), color=(30, 90, 160)):
    buffer = BytesIO()
    Image.new("RGB", size, color).save(buffer, format=fmt)
    return buffer.getvalue()


def upload(c, content=None, mime="image/png", filename="cover.png", **metadata):
    content = content if content is not None else image_bytes()
    data = {
        "display_name": metadata.get("display_name", "تصویر آزمون"),
        "alt_text": metadata.get("alt_text", "تصویر آموزشی واقعی"),
        "caption": metadata.get("caption", "زیرنویس مستقل تصویر"),
        "is_decorative": str(metadata.get("is_decorative", False)).lower(),
    }
    return c.post(
        "/admin/media",
        data=data,
        files={"file": (filename, content, mime)},
    )


def test_media_upload_generates_server_dimensions_variants_and_private_preview(tmp_path, monkeypatch):
    monkeypatch.setattr(content_main, "MEDIA_DIR", tmp_path)
    c = client()

    response = upload(c)
    assert response.status_code == 201, response.text
    asset = response.json()
    assert asset["width"] == 1800
    assert asset["height"] == 900
    assert asset["mime_type"] == "image/png"
    assert asset["status"] == "draft"
    assert asset["display_name"] == "تصویر آزمون"
    assert asset["alt_text"] == "تصویر آموزشی واقعی"
    assert [item["width"] for item in asset["variants"]] == [320, 640, 960, 1280, 1600]
    assert all(item["mime_type"] == "image/webp" for item in asset["variants"])

    assert c.get(service_path(asset["preview_url"])).status_code == 200
    assert c.get(service_path(asset["url"])).status_code == 404
    assert c.get(service_path(asset["variants"][0]["url"])).status_code == 404


def test_external_image_urls_require_exact_https_allowlisted_hosts(monkeypatch):
    monkeypatch.setenv("MEDIA_ALLOWED_EXTERNAL_HOSTS", "cdn.example.org,images.example.net")

    assert content_main.is_allowed_image_url("/api/content/media/" + "a" * 32 + ".webp")
    assert content_main.is_allowed_image_url("https://cdn.example.org/photo.webp")
    assert content_main.is_allowed_image_url("https://CDN.EXAMPLE.ORG/photo.webp")
    assert content_main.is_allowed_image_url("https://images.example.net:443/photo.webp")

    rejected = [
        "http://cdn.example.org/photo.webp",
        "https://evil.example/photo.webp",
        "https://sub.cdn.example.org/photo.webp",
        "https://cdn.example.org.evil.test/photo.webp",
        "https://cdn.example.org:8443/photo.webp",
        "https://user@cdn.example.org/photo.webp",
        "ftp://cdn.example.org/photo.webp",
        "//cdn.example.org/photo.webp",
    ]
    assert all(not content_main.is_allowed_image_url(value) for value in rejected)


def test_media_upload_normalizes_exif_orientation_before_storing_dimensions_and_variants(tmp_path, monkeypatch):
    monkeypatch.setattr(content_main, "MEDIA_DIR", tmp_path)
    c = client()

    source = Image.new("RGB", (1800, 900), (40, 100, 160))
    exif = source.getexif()
    exif[274] = 6  # Rotate 90 degrees clockwise according to EXIF orientation.
    buffer = BytesIO()
    source.save(buffer, format="JPEG", exif=exif)

    response = upload(c, content=buffer.getvalue(), mime="image/jpeg", filename="oriented.jpg")
    assert response.status_code == 201, response.text
    asset = response.json()
    assert (asset["width"], asset["height"]) == (900, 1800)

    original_key = asset["url"].rsplit("/", 1)[-1]
    with Image.open(tmp_path / original_key) as normalized:
        assert normalized.size == (900, 1800)
        assert normalized.getexif().get(274, 1) == 1

    assert [(item["width"], item["height"]) for item in asset["variants"]] == [(320, 640), (640, 1280)]
    assert all(item["mime_type"] == "image/webp" for item in asset["variants"])


def test_unreferenced_media_can_be_deleted_with_all_generated_variants(tmp_path, monkeypatch):
    monkeypatch.setattr(content_main, "MEDIA_DIR", tmp_path)
    c = client()
    asset = upload(c).json()
    storage_keys = [
        asset["url"].rsplit("/", 1)[-1],
        *[item["url"].rsplit("/", 1)[-1] for item in asset["variants"]],
    ]
    assert all((tmp_path / key).is_file() for key in storage_keys)

    deleted = c.delete(f"/admin/media/{asset['id']}")
    assert deleted.status_code == 200, deleted.text
    assert deleted.json() == {"deleted": True}
    assert all(not (tmp_path / key).exists() for key in storage_keys)
    assert c.get(service_path(asset["url"])).status_code == 404
    assert list(tmp_path.iterdir()) == []


def test_media_association_requires_descriptive_alt_or_explicit_decorative_and_controls_public_access(tmp_path, monkeypatch):
    monkeypatch.setattr(content_main, "MEDIA_DIR", tmp_path)
    c = client()
    asset = upload(c).json()

    invalid = c.post(
        "/admin/media/associate",
        json={
            "owner_type": "article", "owner_id": "71", "is_public": True,
            "assets": [{
                "url": asset["url"], "purpose": "cover", "alt_text": "",
                "caption": "زیرنویس مستقل", "is_decorative": False, "sort_order": 0,
            }],
        },
    )
    assert invalid.status_code == 422
    assert c.get(service_path(asset["url"])).status_code == 404

    associated = c.post(
        "/admin/media/associate",
        json={
            "owner_type": "article", "owner_id": "71", "is_public": True,
            "assets": [{
                "url": asset["url"], "purpose": "cover", "alt_text": "نمودار یک مسئله آموزشی",
                "caption": "زیرنویس جداگانه", "is_decorative": False, "sort_order": 0,
            }],
        },
    )
    assert associated.status_code == 200, associated.text
    assert associated.json()["linked"] == 1

    original = c.get(service_path(asset["url"]))
    assert original.status_code == 200
    assert original.headers["content-type"] == "image/png"
    assert original.headers["x-content-type-options"] == "nosniff"
    assert original.headers["cache-control"] == "public, max-age=0, s-maxage=60, stale-while-revalidate=30"

    variant = c.get(service_path(asset["variants"][0]["url"]))
    assert variant.status_code == 200
    assert variant.headers["content-type"] == "image/webp"
    # Media may be detached or made private; variants must therefore remain promptly revalidatable.
    assert variant.headers["cache-control"] == "public, max-age=0, s-maxage=60, stale-while-revalidate=30"

    metadata = c.get("/media/metadata", params=[("url", asset["url"])])
    assert metadata.status_code == 200
    image_metadata = metadata.json()[asset["url"]]
    assert image_metadata["width"] == 1800
    assert image_metadata["height"] == 900
    assert image_metadata["alt_text"] == "نمودار یک مسئله آموزشی"
    assert image_metadata["caption"] == "زیرنویس جداگانه"
    assert len(image_metadata["variants"]) == 5

    blocked_delete = c.delete(f"/admin/media/{asset['id']}")
    assert blocked_delete.status_code == 409

    decorative = c.put(
        f"/admin/media/{asset['id']}",
        json={
            "display_name": "نمودار",
            "alt_text": None,
            "caption": None,
            "is_decorative": True,
            "focal_x": 0.25,
            "focal_y": 0.75,
        },
    )
    assert decorative.status_code == 200, decorative.text
    refreshed_metadata = c.get("/media/metadata", params=[("url", asset["url"])]).json()[asset["url"]]
    assert refreshed_metadata["is_decorative"] is False
    assert refreshed_metadata["alt_text"] == "نمودار یک مسئله آموزشی"
    assert refreshed_metadata["caption"] == "زیرنویس جداگانه"
    assert refreshed_metadata["focal_x"] == 0.25
    assert refreshed_metadata["focal_y"] == 0.75

    removed = c.post(
        "/admin/media/associate",
        json={"owner_type": "article", "owner_id": "71", "is_public": False, "assets": []},
    )
    assert removed.status_code == 200
    assert removed.json()["linked"] == 0
    assert c.get(service_path(asset["url"])).status_code == 404
    assert c.get(service_path(asset["preview_url"])).status_code == 404
    assert list(tmp_path.iterdir()) == []


def test_media_rejects_mime_spoofing_malformed_oversized_and_decompression_bomb(tmp_path, monkeypatch):
    monkeypatch.setattr(content_main, "MEDIA_DIR", tmp_path)
    c = client()

    png_bytes = image_bytes("PNG", (10, 10))
    fake_mime = upload(c, content=png_bytes, mime="image/jpeg", filename="fake.jpg")
    assert fake_mime.status_code == 415

    malformed = upload(c, content=b"not an image", mime="image/png")
    assert malformed.status_code == 415

    too_large = upload(c, content=b"x" * (5 * 1024 * 1024 + 1), mime="image/png")
    assert too_large.status_code == 413

    monkeypatch.setattr(content_main, "MAX_IMAGE_PIXELS", 10)
    pixel_bomb = upload(c, content=png_bytes, mime="image/png")
    assert pixel_bomb.status_code == 413
    assert list(tmp_path.iterdir()) == []


def test_media_admin_api_requires_authentication_and_legacy_uuid_images_remain_readable(tmp_path, monkeypatch):
    monkeypatch.setattr(content_main, "MEDIA_DIR", tmp_path)
    c = TestClient(app)
    assert c.get("/admin/media").status_code == 401
    assert c.post("/admin/media", files={"file": ("x.png", image_bytes(), "image/png")}).status_code == 403

    legacy_key = f"{uuid4().hex}.jpg"
    (tmp_path / legacy_key).write_bytes(b"legacy-image-bytes")
    legacy = c.get(f"/media/{legacy_key}")
    assert legacy.status_code == 200
    assert legacy.headers["content-type"] == "image/jpeg"
    assert legacy.content == b"legacy-image-bytes"



def test_published_cms_page_exposes_only_public_registered_media_metadata(tmp_path, monkeypatch):
    monkeypatch.setattr(content_main, "MEDIA_DIR", tmp_path)
    c = client()
    asset = upload(c, alt_text="تصویر شاخص آزمایشی").json()

    page = c.post(
        "/admin/pages",
        json={
            "slug": "media-registry-fixture",
            "title": "Media registry fixture",
            "description": "Fixture used only in automated tests.",
            "content": "Temporary page content for the media API test.",
            "image_url": asset["url"],
            "image_alt": "تصویر شاخص آزمایشی",
            "status": "published",
        },
    )
    assert page.status_code == 201, page.text

    association = c.post(
        "/admin/media/associate",
        json={
            "owner_type": "site_page",
            "owner_id": str(page.json()["id"]),
            "is_public": True,
            "assets": [{
                "url": asset["url"],
                "purpose": "cover",
                "alt_text": "تصویر شاخص آزمایشی",
                "caption": "توضیح مستقل رسانه",
                "is_decorative": False,
                "sort_order": 0,
            }],
        },
    )
    assert association.status_code == 200, association.text

    public_page = c.get("/pages/media-registry-fixture")
    assert public_page.status_code == 200, public_page.text
    metadata = public_page.json()["media_assets"][asset["url"]]
    assert metadata["width"] == 1800
    assert metadata["height"] == 900
    assert metadata["alt_text"] == "تصویر شاخص آزمایشی"
    assert metadata["caption"] == "توضیح مستقل رسانه"
    assert len(metadata["variants"]) == 5

    second_page = c.post(
        "/admin/pages",
        json={
            "slug": "media-registry-second-fixture",
            "title": "Second media fixture",
            "description": "Second fixture used only in automated tests.",
            "content": "Temporary page content for the owner-scoped metadata test.",
            "image_url": asset["url"],
            "image_alt": "Alt متن دوم در صفحه دوم",
            "status": "published",
        },
    )
    assert second_page.status_code == 201, second_page.text
    second_association = c.post(
        "/admin/media/associate",
        json={
            "owner_type": "site_page",
            "owner_id": str(second_page.json()["id"]),
            "is_public": True,
            "assets": [{
                "url": asset["url"],
                "purpose": "cover",
                "alt_text": "Alt متن دوم در صفحه دوم",
                "caption": "زیرنویس دوم",
                "is_decorative": False,
                "sort_order": 0,
            }],
        },
    )
    assert second_association.status_code == 200, second_association.text
    second_public_page = c.get("/pages/media-registry-second-fixture")
    assert second_public_page.status_code == 200
    assert second_public_page.json()["media_assets"][asset["url"]]["alt_text"] == "Alt متن دوم در صفحه دوم"
    assert second_public_page.json()["media_assets"][asset["url"]]["caption"] == "زیرنویس دوم"

    defaults_update = c.put(
        f"/admin/media/{asset['id']}",
        json={
            "display_name": "پیش‌فرض رسانه",
            "alt_text": "Alt پیش‌فرض رسانه",
            "caption": "زیرنویس پیش‌فرض رسانه",
            "is_decorative": True,
            "focal_x": 0.4,
            "focal_y": 0.6,
        },
    )
    assert defaults_update.status_code == 200, defaults_update.text
    first_after_default_update = c.get("/pages/media-registry-fixture").json()["media_assets"][asset["url"]]
    second_after_default_update = c.get("/pages/media-registry-second-fixture").json()["media_assets"][asset["url"]]
    assert first_after_default_update["alt_text"] == "تصویر شاخص آزمایشی"
    assert first_after_default_update["caption"] == "توضیح مستقل رسانه"
    assert first_after_default_update["is_decorative"] is False
    assert second_after_default_update["alt_text"] == "Alt متن دوم در صفحه دوم"
    assert second_after_default_update["caption"] == "زیرنویس دوم"
    assert second_after_default_update["is_decorative"] is False
    assert first_after_default_update["focal_x"] == 0.4
    assert first_after_default_update["focal_y"] == 0.6

    assert c.get(service_path(asset["url"])).status_code == 200


def test_people_media_metadata_batch_is_scoped_to_each_owner(tmp_path, monkeypatch):
    monkeypatch.setattr(content_main, "MEDIA_DIR", tmp_path)
    c = client()
    asset = upload(c).json()

    for owner_id, alt_text, caption in [
        ("101", "Alt اختصاصی مشاور اول", "زیرنویس مشاور اول"),
        ("202", "Alt اختصاصی مشاور دوم", "زیرنویس مشاور دوم"),
    ]:
        associated = c.post(
            "/admin/media/associate",
            json={
                "owner_type": "mentor",
                "owner_id": owner_id,
                "is_public": True,
                "assets": [{
                    "url": asset["url"],
                    "purpose": "avatar",
                    "alt_text": alt_text,
                    "caption": caption,
                    "is_decorative": False,
                    "sort_order": 0,
                }],
            },
        )
        assert associated.status_code == 200, associated.text

    response = c.get(
        "/media/metadata/owners",
        params=[
            ("owner_type", "mentor"),
            ("owner_id", "101"),
            ("owner_id", "202"),
            ("url", asset["url"]),
        ],
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["101"][asset["url"]]["alt_text"] == "Alt اختصاصی مشاور اول"
    assert result["101"][asset["url"]]["caption"] == "زیرنویس مشاور اول"
    assert result["202"][asset["url"]]["alt_text"] == "Alt اختصاصی مشاور دوم"
    assert result["202"][asset["url"]]["caption"] == "زیرنویس مشاور دوم"

    no_access = c.get(
        "/media/metadata/owners",
        params=[
            ("owner_type", "mentor"),
            ("owner_id", "303"),
            ("url", asset["url"]),
        ],
    )
    assert no_access.status_code == 200
    assert no_access.json() == {"303": {}}
