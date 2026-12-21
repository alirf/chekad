from datetime import datetime, timedelta, timezone
from io import BytesIO
import os
from pathlib import Path
import re
import warnings
from typing import Literal
from urllib.parse import urlsplit
from uuid import uuid4

import httpx
from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, Request, Response, UploadFile
from fastapi.responses import FileResponse
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy import and_, func, or_, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import settings
from app.cache_policy import install_content_cache_middleware
from app.db import engine, get_db
from app import models
from app.taxonomy import has_duplicate_label, normalize_controlled_tags, normalize_search_text, normalize_taxonomy_display

app = FastAPI(title=f"Chekad {settings.service_name}", version="0.3.0")
install_content_cache_middleware(app, settings)


_SEARCH_CHARACTER_REPLACEMENTS = (
    ("ي", "ی"), ("ى", "ی"), ("ك", "ک"), ("ۀ", "ه"), ("ة", "ه"),
    ("ؤ", "و"), ("إ", "ا"), ("أ", "ا"), ("\u0640", ""),
    ("\u200c", " "), ("\u200d", " "),
    ("\u00a0", " "), ("\u2000", " "), ("\u2001", " "),
    ("\u2002", " "), ("\u2003", " "), ("\u2004", " "),
    ("\u2005", " "), ("\u2006", " "), ("\u2007", " "),
    ("\u2008", " "), ("\u2009", " "), ("\u200a", " "),
    ("\u202f", " "), ("\u205f", " "), ("\u3000", " "),
)
_SEARCH_MARKS = tuple(chr(codepoint) for codepoint in (*range(0x064B, 0x0660), 0x0670))


def _normalized_search_expression(column):
    """Apply the same Arabic/Persian and spacing rules to stored text in SQL."""
    expression = func.lower(column)
    for source, target in _SEARCH_CHARACTER_REPLACEMENTS:
        expression = func.replace(expression, source, target)
    for mark in _SEARCH_MARKS:
        expression = func.replace(expression, mark, "")
    for whitespace in ("\t", "\r", "\n", "\f", "\v"):
        expression = func.replace(expression, whitespace, " ")
    for _ in range(3):
        expression = func.replace(expression, "  ", " ")
    return expression


def _normalized_search_pattern(value: str) -> str:
    normalized = normalize_search_text(value)
    escaped = normalized.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def _apply_public_search(query, value: str | None, *columns):
    normalized = normalize_search_text(value or "")
    if not normalized:
        return query
    pattern = _normalized_search_pattern(normalized)
    return query.filter(or_(*[
        _normalized_search_expression(column).ilike(pattern, escape="\\")
        for column in columns if column is not None
    ]))


MAX_PUBLIC_PAGE_OFFSET = 100_000


def validate_public_pagination(page: int, page_size: int) -> None:
    """Bound deep offsets so public list endpoints cannot trigger unbounded scans."""
    if (page - 1) * page_size > MAX_PUBLIC_PAGE_OFFSET:
        raise HTTPException(422, "صفحه‌بندی خارج از محدوده مجاز است.")


def is_allowed_image_url(value: str | None) -> bool:
    """Accept owned media or HTTPS images hosted by an explicitly configured exact hostname."""
    if value is None or value == "":
        return True
    if re.fullmatch(r"/api/content/media/[a-f0-9]{32}[.](?:jpg|png|webp)", value):
        return True
    try:
        parsed = urlsplit(value)
        port = parsed.port
    except ValueError:
        return False
    if (
        parsed.scheme.lower() != "https"
        or not parsed.hostname
        or parsed.username is not None
        or parsed.password is not None
        or port not in (None, 443)
    ):
        return False
    allowed_hosts = {
        host.strip().lower().rstrip(".")
        for host in os.getenv("MEDIA_ALLOWED_EXTERNAL_HOSTS", "").split(",")
        if host.strip()
    }
    return parsed.hostname.lower().rstrip(".") in allowed_hosts


async def require_admin(request: Request) -> dict:
    if request.method not in {"GET", "HEAD", "OPTIONS"}:
        origin = request.headers.get("origin")
        parsed = urlsplit(origin or "")
        configured = urlsplit(settings.public_site_origin.strip())
        if not origin or parsed.scheme not in {"http", "https"} or not parsed.netloc or parsed.path not in ("", "/") or parsed.query or parsed.fragment or parsed.username or parsed.password:
            raise HTTPException(403, "مبدأ درخواست مدیریتی معتبر نیست.")
        if configured.scheme and configured.netloc:
            matches = f"{parsed.scheme}://{parsed.netloc}".lower() == f"{configured.scheme}://{configured.netloc}".lower()
        else:
            host = request.headers.get("x-forwarded-host") or request.headers.get("host", "")
            proto = request.headers.get("x-forwarded-proto") or request.url.scheme
            matches = parsed.netloc.lower() == host.lower() and parsed.scheme.lower() == proto.lower()
        if not matches:
            raise HTTPException(403, "مبدأ درخواست مدیریتی با وب‌سایت چکاد مطابقت ندارد.")
    headers = {}
    if request.headers.get("cookie"):
        headers["Cookie"] = request.headers["cookie"]
    if request.headers.get("authorization"):
        headers["Authorization"] = request.headers["authorization"]
    if not headers:
        raise HTTPException(401, "احراز هویت مدیر لازم است.")
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            response = await client.get(settings.auth_internal_url.rstrip("/") + "/me", headers=headers)
    except httpx.RequestError as exc:
        raise HTTPException(503, "سرویس احراز هویت در دسترس نیست.") from exc
    if response.status_code != 200:
        raise HTTPException(401, "نشست مدیر معتبر نیست.")
    admin = response.json()
    if not isinstance(admin, dict) or not isinstance(admin.get("id"), int):
        raise HTTPException(503, "پاسخ سرویس احراز هویت معتبر نیست.")
    return admin


@app.get("/health/live")
def health_live():
    return {"status": "ok", "service": settings.service_name}


@app.get("/health/ready")
@app.get("/health")
def health_ready():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail={"status": "not_ready", "service": settings.service_name, "dependency": "database"},
        ) from exc
    return {"status": "ok", "service": settings.service_name, "db": "ok"}


class SEOInput(BaseModel):
    seo_title: str | None = Field(default=None, max_length=240)
    seo_description: str | None = Field(default=None, max_length=320)
    canonical_path: str | None = Field(default=None, max_length=512)
    robots_index: bool = False
    robots_follow: bool = True
    og_title: str | None = Field(default=None, max_length=240)
    og_description: str | None = Field(default=None, max_length=320)
    og_image_url: str | None = Field(default=None, max_length=1000)
    og_image_alt: str | None = Field(default=None, max_length=250)
    focus_terms: list[str] = Field(default_factory=list, max_length=20)

    @field_validator("canonical_path")
    @classmethod
    def validate_canonical_path(cls, value):
        if value is None:
            return None
        value = value.strip()
        if not value:
            return None
        if (
            not value.startswith("/")
            or value.startswith("//")
            or "\\" in value
            or "?" in value
            or "#" in value
            or any(part in {".", ".."} for part in value.split("/"))
            or (value.endswith("/") and value != "/")
            or not is_allowed_public_route_path(value)
            or value in {"/resources/physics", "/resources/computer"}
        ):
            raise ValueError("Canonical باید یک مسیر عمومی داخلی و شناخته‌شده باشد.")
        return value

    @field_validator("og_image_url")
    @classmethod
    def validate_og_image_url(cls, value):
        if value is None:
            return None
        value = value.strip()
        if not value:
            return None
        if not is_allowed_image_url(value):
            raise ValueError("تصویر شبکه اجتماعی باید رسانه داخلی یا HTTPS روی دامنه مجاز باشد.")
        return value

    @field_validator("focus_terms")
    @classmethod
    def normalize_focus_terms(cls, values):
        result = []
        seen = set()
        for term in values:
            normalized = term.strip()
            if not normalized or len(normalized) > 80:
                raise ValueError("هر عبارت هدف باید بین ۱ تا ۸۰ نویسه باشد.")
            key = normalized.casefold()
            if key not in seen:
                result.append(normalized)
                seen.add(key)
        return result


def has_page_content(content, sections) -> bool:
    def has_text(value):
        return isinstance(value, str) and bool(value.strip())

    has_meaningful_section = any(
        (
            block.get("type") == "image" and has_text(block.get("image_url"))
        )
        or (
            block.get("type") == "features"
            and (
                has_text(block.get("title"))
                or (
                    isinstance(block.get("items"), list)
                    and any(has_text(item) for item in block["items"])
                )
            )
        )
        or (
            block.get("type") in {"heading", "text", "cta"}
            and any(has_text(block.get(key)) for key in ("title", "body"))
        )
        for block in (sections or []) if isinstance(block, dict)
    )
    return has_text(content) or has_meaningful_section


class PageInput(SEOInput):
    slug: str = Field(min_length=1, max_length=120, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=1, max_length=240)
    description: str = ""
    content: str = ""
    sections: list[dict] = Field(default_factory=list, max_length=40)
    layout: Literal["standard", "wide", "narrow", "split"] = "standard"
    image_url: str | None = None
    image_alt: str | None = Field(default=None, max_length=250)
    status: Literal["draft", "published"] = "draft"

    @model_validator(mode="after")
    def validate_page_seo(self):
        if self.canonical_path and self.canonical_path != page_path_for_slug(self.slug):
            raise ValueError("Canonical صفحه باید مسیر عمومی متناظر با همین شناسه باشد.")
        if self.status == "draft" and self.robots_index:
            raise ValueError("صفحه پیش‌نویس نمی‌تواند قابل ایندکس باشد.")
        if self.status == "published" and not has_page_content(self.content, self.sections):
            raise ValueError("صفحه منتشرشده باید پیش از انتشار محتوای واقعی داشته باشد.")
        return self

    @field_validator("sections")
    @classmethod
    def validate_sections(cls, value):
        allowed = {"heading", "text", "image", "features", "cta"}
        for block in value:
            if not isinstance(block, dict) or block.get("type") not in allowed:
                raise ValueError("ساختار یکی از بخش‌های صفحه معتبر نیست.")
            for key in ("image_url", "url"):
                link = block.get(key)
                if not link:
                    continue
                if key == "image_url":
                    valid_link = isinstance(link, str) and is_allowed_image_url(link)
                else:
                    parsed_link = urlsplit(link) if isinstance(link, str) else None
                    valid_link = isinstance(link, str) and (
                        (link.startswith("/") and not link.startswith("//") and "\\" not in link)
                        or (
                            parsed_link is not None
                            and parsed_link.scheme == "https"
                            and parsed_link.netloc
                            and not parsed_link.username
                            and not parsed_link.password
                        )
                    )
                if not valid_link:
                    raise ValueError("تصویر باید رسانه داخلی یا HTTPS روی دامنه مجاز باشد و مقصد پیوند معتبر باشد.")
            image_alt = block.get("image_alt")
            if image_alt is not None and (not isinstance(image_alt, str) or len(image_alt) > 250):
                raise ValueError("متن جایگزین تصویر باید حداکثر ۲۵۰ نویسه باشد.")
        return value


class ArticleInput(SEOInput):
    slug: str = Field(min_length=1, max_length=160, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=1, max_length=240)
    excerpt: str = Field(default="", max_length=2000)
    answer_summary: str | None = Field(default=None, max_length=1000)
    key_takeaways: list[str] = Field(default_factory=list, max_length=8)
    body: str = ""
    category: str = Field(default="عمومی", min_length=1, max_length=80)
    tags: str = Field(default="", max_length=500)
    track: Literal["olympiad", "konkur"] | None = None
    field: Literal["physics", "computer", "humanities", "mathematics", "experimental_sciences"] | None = None
    author_name: str | None = Field(default=None, max_length=160)
    author_verified: bool = False
    reviewer_name: str | None = Field(default=None, max_length=160)
    reviewer_verified: bool = False
    content_owner: str | None = Field(default=None, max_length=160)
    sources: list[dict[str, str]] = Field(default_factory=list, max_length=20)
    reviewed_at: datetime | None = None
    cover_image_url: str | None = Field(default=None, max_length=1000)
    cover_image_alt: str | None = Field(default=None, max_length=250)
    status: Literal["draft", "published"] = "draft"

    @field_validator("title", "category")
    @classmethod
    def validate_article_required_text(cls, value):
        normalized = normalize_taxonomy_display(value)
        if not normalized:
            raise ValueError("عنوان و دسته‌بندی مقاله نباید خالی باشند.")
        return normalized

    @field_validator("answer_summary")
    @classmethod
    def normalize_article_answer_summary(cls, value):
        normalized = value.strip() if value else None
        return normalized or None

    @field_validator("key_takeaways")
    @classmethod
    def normalize_article_key_takeaways(cls, value):
        normalized = []
        for item in value:
            text = item.strip()
            if not text:
                continue
            if len(text) > 240:
                raise ValueError("هر نکته کلیدی باید حداکثر ۲۴۰ نویسه باشد.")
            if text not in normalized:
                normalized.append(text)
        if len(normalized) > 8:
            raise ValueError("حداکثر ۸ نکته کلیدی برای هر مقاله مجاز است.")
        return normalized

    @field_validator("tags")
    @classmethod
    def normalize_article_tags(cls, value):
        return normalize_controlled_tags(value)

    @field_validator("author_name", "reviewer_name", "content_owner")
    @classmethod
    def normalize_article_people(cls, value):
        normalized = value.strip() if value else None
        return normalized or None

    @field_validator("sources")
    @classmethod
    def validate_article_sources(cls, value):
        normalized = []
        for source in value:
            title = (source.get("title") or "").strip()
            url = (source.get("url") or "").strip()
            publisher = (source.get("publisher") or "").strip()
            accessed_at = (source.get("accessed_at") or "").strip()
            try:
                parsed_url = urlsplit(url)
                valid_url = (
                    parsed_url.scheme.lower() == "https"
                    and bool(parsed_url.hostname)
                    and parsed_url.username is None
                    and parsed_url.password is None
                    and parsed_url.port in (None, 443)
                    and not any(character.isspace() for character in url)
                )
                if accessed_at:
                    datetime.fromisoformat(accessed_at.replace("Z", "+00:00"))
            except ValueError:
                valid_url = False
            if not title or not valid_url or len(title) > 240 or len(url) > 1000 or len(publisher) > 160 or len(accessed_at) > 40:
                raise ValueError("هر منبع باید عنوان و URL معتبر HTTPS داشته باشد؛ تاریخ بررسی نیز باید قالب ISO معتبر داشته باشد.")
            normalized.append({"title": title, "url": url, "publisher": publisher, "accessed_at": accessed_at})
        return normalized

    @model_validator(mode="after")
    def validate_article_seo(self):
        if self.canonical_path and self.canonical_path != f"/blog/{self.slug}":
            raise ValueError("Canonical مقاله باید مسیر عمومی همین مقاله باشد.")
        if self.status == "draft" and self.robots_index:
            raise ValueError("مقاله پیش‌نویس نمی‌تواند قابل ایندکس باشد.")
        if (self.track is None) != (self.field is None):
            raise ValueError("برای اتصال آموزشی مقاله، مسیر و گروه/رشته باید هر دو تعیین شوند.")
        valid_fields = {
            "olympiad": {"physics", "computer"},
            "konkur": {"humanities", "mathematics", "experimental_sciences"},
        }
        if self.track and self.field not in valid_fields[self.track]:
            raise ValueError("ترکیب مسیر آموزشی و گروه/رشته برای مقاله معتبر نیست.")
        if self.author_verified and not self.author_name:
            raise ValueError("تأیید نویسنده بدون ثبت نام او مجاز نیست.")
        if self.reviewer_verified and not self.reviewer_name:
            raise ValueError("تأیید بازبین علمی بدون ثبت نام او مجاز نیست.")
        if self.reviewed_at and not self.reviewer_verified:
            raise ValueError("ثبت تاریخ بازبینی نیازمند بازبین علمی تأییدشده است.")
        if self.status == "published" and not self.body.strip():
            raise ValueError("مقاله برای انتشار باید متن اصلی داشته باشد.")
        return self


def is_allowed_public_route_path(value: str) -> bool:
    static_paths = {
        "/", "/about", "/contact", "/privacy", "/terms", "/olympiads/physics",
        "/olympiads/computer", "/mentorship", "/mentorship/apply", "/tutoring",
        "/exams", "/blog",
    }
    if value in static_paths | {"/questions", "/question-sets", "/resources"}:
        return True
    if re.fullmatch(r"/(?:blog|exams|pages|questions|question-sets)/[a-z0-9]+(?:-[a-z0-9]+)*", value):
        return True
    if value in {"/resources/physics", "/resources/computer"}:
        return True
    if re.fullmatch(r"/resources/(?:olympiad|konkur)", value):
        return True
    resource_scope = r"(?:olympiad/(?:physics|computer)|konkur/(?:humanities|mathematics|experimental_sciences))"
    if re.fullmatch(rf"/resources/{resource_scope}", value):
        return True
    if re.fullmatch(rf"/resources/{resource_scope}/past-exams", value):
        return True
    if re.fullmatch(rf"/resources/{resource_scope}/items/[a-z0-9]+(?:-[a-z0-9]+)*", value):
        return True
    if re.fullmatch(rf"/resources/{resource_scope}/categories/[a-z0-9]+(?:-[a-z0-9]+)*(?:/[a-z0-9]+(?:-[a-z0-9]+)*)*", value):
        return True
    if re.fullmatch(r"/(?:tutoring|mentorship)/[1-9][0-9]*", value):
        return True
    return False


def page_path_for_slug(slug: str) -> str:
    special_paths = {
        "home": "/", "about": "/about", "contact": "/contact",
        "mentorship": "/mentorship", "tutoring": "/tutoring",
        "exams": "/exams", "blog": "/blog", "privacy": "/privacy",
        "terms": "/terms", "resources": "/resources",
        "resources-olympiad": "/resources/olympiad", "resources-konkur": "/resources/konkur",
        "resources-olympiad-physics": "/resources/olympiad/physics",
        "resources-olympiad-computer": "/resources/olympiad/computer",
        "resources-konkur-humanities": "/resources/konkur/humanities",
        "resources-konkur-mathematics": "/resources/konkur/mathematics",
        "resources-konkur-experimental-sciences": "/resources/konkur/experimental_sciences",
        "olympiad-physics": "/olympiads/physics",
        "olympiad-computer": "/olympiads/computer",
    }
    return special_paths.get(slug, f"/pages/{slug}")


class RedirectInput(BaseModel):
    source_path: str = Field(min_length=2, max_length=512)
    target_path: str = Field(min_length=2, max_length=512)

    @field_validator("source_path", "target_path")
    @classmethod
    def validate_internal_path(cls, value, info):
        if info.field_name == "target_path" and value in {"/resources/physics", "/resources/computer"}:
            raise ValueError("مسیر قدیمی منابع تا زمان تعیین مقصد Canonical نمی‌تواند مقصد Redirect باشد.")
        if (
            not value.startswith("/")
            or value.startswith("//")
            or "\\" in value
            or "?" in value
            or "#" in value
            or any(segment in {".", ".."} for segment in value.split("/"))
            or not re.fullmatch(r"/[A-Za-z0-9/_-]+", value)
            or value.endswith("/")
            or not is_allowed_public_route_path(value)
        ):
            raise ValueError("مسیر Redirect باید یک مسیر عمومی شناخته‌شده و Canonical باشد.")
        return value


def add_url_redirect(db: Session, source_path: str, target_path: str, *, flatten_existing: bool = False) -> models.UrlRedirect:
    if source_path == target_path:
        raise HTTPException(422, "مبدأ و مقصد Redirect نمی‌توانند یکسان باشند.")
    if not is_allowed_public_route_path(source_path) or not is_allowed_public_route_path(target_path):
        raise HTTPException(422, "Redirect فقط بین مسیرهای عمومی شناخته‌شده مجاز است.")
    if target_path in {"/resources/physics", "/resources/computer"}:
        raise HTTPException(422, "مسیر قدیمی منابع تا زمان تعیین مقصد Canonical نمی‌تواند مقصد Redirect باشد.")
    if db.query(models.UrlRedirect).filter_by(source_path=source_path).first():
        raise HTTPException(409, "برای این مسیر قبلاً Redirect ثبت شده است.")
    if db.query(models.UrlRedirect).filter_by(source_path=target_path).first():
        raise HTTPException(422, "مقصد Redirect خودش مبدأ Redirect دیگری است؛ زنجیره مجاز نیست.")
    incoming = db.query(models.UrlRedirect).filter_by(target_path=source_path).all()
    if incoming and not flatten_existing:
        raise HTTPException(422, "این مسیر مقصد Redirect دیگری است و ایجاد زنجیره مجاز نیست.")
    if flatten_existing:
        for redirect in incoming:
            redirect.target_path = target_path
    row = models.UrlRedirect(source_path=source_path, target_path=target_path, status_code=301)
    db.add(row)
    db.flush()
    return row


def redirect_dict(row: models.UrlRedirect):
    return {"id": row.id, "source_path": row.source_path, "target_path": row.target_path, "status_code": 301, "created_at": row.created_at}


class ExamInput(SEOInput):
    slug: str = Field(min_length=1, max_length=160, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=1, max_length=240)
    description: str = ""
    track: Literal["olympiad", "konkur"] = "olympiad"
    field: Literal["physics", "computer", "humanities", "mathematics", "experimental_sciences"]
    exam_type: str | None = Field(default=None, max_length=80)
    stage: str = Field(default="", max_length=80)
    year: int | None = Field(default=None, ge=1300, le=2200)
    session: str | None = Field(default=None, max_length=80)
    starts_at: str = ""
    duration_minutes: int = Field(default=0, ge=0, le=10000)
    registration_url: str | None = None
    status: Literal["draft", "published", "upcoming", "closed", "completed"] = "draft"
    cover_image_url: str | None = None
    cover_image_alt: str | None = Field(default=None, max_length=250)
    robots_index: bool = False

    @model_validator(mode="after")
    def validate_exam_seo(self):
        valid_fields = {
            "olympiad": {"physics", "computer"},
            "konkur": {"humanities", "mathematics", "experimental_sciences"},
        }
        if self.field not in valid_fields[self.track]:
            raise ValueError("ترکیب مسیر آموزشی و گروه/رشته آزمون معتبر نیست.")
        if self.status != "draft" and "robots_index" not in self.model_fields_set:
            self.robots_index = True
        if self.canonical_path and self.canonical_path != f"/exams/{self.slug}":
            raise ValueError("Canonical آزمون باید مسیر عمومی همین آزمون باشد.")
        if self.status == "draft" and self.robots_index:
            raise ValueError("آزمون پیش‌نویس نمی‌تواند قابل ایندکس باشد.")
        return self

    @field_validator("registration_url")
    @classmethod
    def validate_registration_url(cls, value):
        if not value:
            return value
        parsed = urlsplit(value)
        safe_path = value.startswith("/") and not value.startswith("//") and "\\\\" not in value
        safe_https = parsed.scheme == "https" and parsed.netloc and not parsed.username and not parsed.password
        if not (safe_path or safe_https):
            raise ValueError("لینک ثبت‌نام باید HTTPS یا مسیر داخلی معتبر باشد.")
        return value




RESOURCE_FIELDS_BY_TRACK = {
    "olympiad": {"physics", "computer"},
    "konkur": {"humanities", "mathematics", "experimental_sciences"},
}


def _resource_category_subtree(db: Session, root: models.ResourceCategory) -> list[models.ResourceCategory]:
    rows = db.query(models.ResourceCategory).all()
    children: dict[int, list[models.ResourceCategory]] = {}
    for item in rows:
        if item.parent_id is not None:
            children.setdefault(item.parent_id, []).append(item)
    result: list[models.ResourceCategory] = []
    stack = [root]
    seen: set[int] = set()
    while stack:
        item = stack.pop()
        if item.id in seen:
            continue
        seen.add(item.id)
        result.append(item)
        stack.extend(children.get(item.id, []))
    return result


def _resource_category_public_paths(db: Session, category: models.ResourceCategory) -> dict[tuple[str, str], str]:
    tracks = [category.track_scope] if category.track_scope else list(RESOURCE_FIELDS_BY_TRACK)
    chain: list[models.ResourceCategory] = []
    cursor: models.ResourceCategory | None = category
    visited: set[int] = set()
    while cursor:
        if cursor.id in visited:
            break
        visited.add(cursor.id)
        chain.insert(0, cursor)
        cursor = db.get(models.ResourceCategory, cursor.parent_id) if cursor.parent_id else None
    slugs = "/".join(item.slug for item in chain)
    paths: dict[tuple[str, str], str] = {}
    for track in tracks:
        if not track:
            continue
        fields = [category.field_scope] if category.field_scope else sorted(RESOURCE_FIELDS_BY_TRACK[track])
        for field in fields:
            if field in RESOURCE_FIELDS_BY_TRACK[track]:
                paths[(track, field)] = f"/resources/{track}/{field}/categories/{slugs}"
    return paths


def validate_resource_taxonomy(track: str, field: str) -> None:
    if field not in RESOURCE_FIELDS_BY_TRACK.get(track, set()):
        raise ValueError("ترکیب مسیر آموزشی و گروه/رشته معتبر نیست.")


def validate_question_filter_scope(track: str | None, field: str | None) -> None:
    if track is not None and track not in RESOURCE_FIELDS_BY_TRACK:
        raise HTTPException(422, "مسیر آموزشی معتبر نیست.")
    if field is not None:
        known_fields = {value for values in RESOURCE_FIELDS_BY_TRACK.values() for value in values}
        if field not in known_fields:
            raise HTTPException(422, "گروه یا رشته معتبر نیست.")
    if track is not None and field is not None:
        try:
            validate_resource_taxonomy(track, field)
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc


def resource_item_path(track: str, field: str, slug: str) -> str:
    return f"/resources/{track}/{field}/items/{slug}"


class SampleQuestionInput(SEOInput):
    slug: str = Field(min_length=1, max_length=160, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=1, max_length=240)
    prompt: str = Field(min_length=1, max_length=30000)
    track: Literal["olympiad", "konkur"]
    field: Literal["physics", "computer", "humanities", "mathematics", "experimental_sciences"]
    subject_id: int | None = Field(default=None, ge=1)
    topic_id: int | None = Field(default=None, ge=1)
    topic: str = Field(default="", max_length=160)
    difficulty: Literal["introductory", "intermediate", "advanced"] = "intermediate"
    question_type: Literal["short_answer", "multiple_choice", "calculation", "proof", "other"] = "short_answer"
    options: list[str] | None = Field(default=None, max_length=8)
    image_url: str | None = Field(default=None, max_length=1000)
    image_alt: str | None = Field(default=None, max_length=250)
    image_caption: str | None = Field(default=None, max_length=300)
    image_width: int | None = Field(default=None, ge=1, le=20000)
    image_height: int | None = Field(default=None, ge=1, le=20000)
    year: int | None = Field(default=None, ge=1900, le=2200)
    stage: str | None = Field(default=None, max_length=80)
    source_owner: str = Field(min_length=1, max_length=200)
    source_reference: str | None = Field(default=None, max_length=1000)
    permission_status: Literal["unknown", "under_review", "approved", "rejected", "revoked"] = "unknown"
    permission_note: str | None = Field(default=None, max_length=3000)
    solution_explanation: str | None = Field(default=None, max_length=30000)
    solution_status: Literal["draft", "published"] = "draft"
    status: Literal["draft", "published", "archived"] = "draft"

    @field_validator("image_url")
    @classmethod
    def validate_question_image_url(cls, value):
        image_url_is_safe(value)
        return value

    @field_validator("options")
    @classmethod
    def normalize_options(cls, values):
        if values is None:
            return None
        normalized = [value.strip() for value in values]
        if any(not value or len(value) > 1000 for value in normalized):
            raise ValueError("گزینه‌های سؤال نباید خالی یا بیش از ۱۰۰۰ نویسه باشند.")
        if len(set(normalized)) != len(normalized):
            raise ValueError("گزینه‌های تکراری مجاز نیستند.")
        return normalized

    @model_validator(mode="after")
    def validate_question_publication(self):
        validate_resource_taxonomy(self.track, self.field)
        if self.topic_id is not None and self.subject_id is None:
            raise ValueError("برای انتخاب مبحث، ابتدا درس را انتخاب کنید.")
        if self.canonical_path and self.canonical_path != f"/questions/{self.slug}":
            raise ValueError("Canonical سؤال باید مسیر همین سؤال باشد.")
        if self.status == "draft" and self.robots_index:
            raise ValueError("سؤال پیش‌نویس نمی‌تواند قابل ایندکس باشد.")
        if self.status == "archived" and self.robots_index:
            raise ValueError("سؤال بایگانی‌شده نمی‌تواند قابل ایندکس باشد.")
        if self.status == "published" and self.permission_status != "approved":
            raise ValueError("انتشار سؤال بدون تأیید حقوق انتشار مجاز نیست.")
        if self.permission_status == "approved" and not (self.permission_note and self.permission_note.strip()):
            raise ValueError("برای تأیید حقوق سؤال باید یادداشت مستند مجوز ثبت شود.")
        if self.robots_index and self.permission_status != "approved":
            raise ValueError("سؤال بدون تأیید حقوق انتشار نمی‌تواند ایندکس شود.")
        if self.solution_status == "published" and not self.solution_explanation:
            raise ValueError("برای انتشار راه‌حل، متن راه‌حل لازم است.")
        if self.image_url and not (self.image_alt and self.image_alt.strip()):
            raise ValueError("برای تصویر سؤال، متن جایگزین الزامی است.")
        if self.image_url and (self.image_width is None or self.image_height is None):
            raise ValueError("ابعاد واقعی تصویر سؤال باید هنگام بارگذاری ثبت شوند.")
        if not self.image_url and (self.image_width is not None or self.image_height is not None):
            raise ValueError("ابعاد تصویر بدون فایل تصویر قابل ثبت نیست.")
        if self.status == "published" and self.question_type == "multiple_choice" and len(self.options or []) < 2:
            raise ValueError("سؤال چهارگزینه‌ای منتشرشده باید دست‌کم دو گزینه داشته باشد.")
        return self


class QuestionSetInput(SEOInput):
    slug: str = Field(min_length=1, max_length=160, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=1, max_length=240)
    description: str = Field(default="", max_length=5000)
    track: Literal["olympiad", "konkur"]
    field: Literal["physics", "computer", "humanities", "mathematics", "experimental_sciences"]
    subject_id: int | None = Field(default=None, ge=1)
    topic_id: int | None = Field(default=None, ge=1)
    topic: str | None = Field(default=None, max_length=160)
    difficulty: Literal["introductory", "intermediate", "advanced"] | None = None
    question_ids: list[int] = Field(default_factory=list, max_length=100)
    permission_status: Literal["unknown", "under_review", "approved", "rejected", "revoked"] = "unknown"
    permission_note: str | None = Field(default=None, max_length=3000)
    status: Literal["draft", "published", "archived"] = "draft"

    @model_validator(mode="after")
    def validate_set_publication(self):
        validate_resource_taxonomy(self.track, self.field)
        if self.topic_id is not None and self.subject_id is None:
            raise ValueError("برای انتخاب مبحث مجموعه، ابتدا درس را انتخاب کنید.")
        if self.canonical_path and self.canonical_path != f"/question-sets/{self.slug}":
            raise ValueError("Canonical مجموعه سؤال باید مسیر همین مجموعه باشد.")
        if self.status in {"draft", "archived"} and self.robots_index:
            raise ValueError("مجموعه پیش‌نویس یا بایگانی‌شده نمی‌تواند قابل ایندکس باشد.")
        if self.status == "published" and self.permission_status != "approved":
            raise ValueError("انتشار مجموعه سؤال بدون تأیید حقوق انتشار مجاز نیست.")
        if self.permission_status == "approved" and not (self.permission_note and self.permission_note.strip()):
            raise ValueError("برای تأیید حقوق مجموعه سؤال باید یادداشت مستند ثبت شود.")
        if self.robots_index and self.permission_status != "approved":
            raise ValueError("مجموعه سؤال بدون تأیید حقوق انتشار نمی‌تواند ایندکس شود.")
        if len(set(self.question_ids)) != len(self.question_ids):
            raise ValueError("شناسه سؤال تکراری در مجموعه مجاز نیست.")
        return self


class QuestionSubjectInput(BaseModel):
    track: Literal["olympiad", "konkur"]
    field: Literal["physics", "computer", "humanities", "mathematics", "experimental_sciences"]
    slug: str = Field(min_length=1, max_length=100, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=1, max_length=160)
    status: Literal["active", "inactive"] = "active"
    sort_order: int = Field(default=0, ge=0, le=100000)

    @field_validator("title")
    @classmethod
    def normalize_subject_title(cls, value):
        normalized = normalize_taxonomy_display(value)
        if not normalized:
            raise ValueError("عنوان درس نباید خالی باشد.")
        return normalized

    @model_validator(mode="after")
    def validate_subject_scope(self):
        validate_resource_taxonomy(self.track, self.field)
        return self


class QuestionTopicInput(BaseModel):
    subject_id: int = Field(ge=1)
    parent_topic_id: int | None = Field(default=None, ge=1)
    slug: str = Field(min_length=1, max_length=100, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=1, max_length=160)
    status: Literal["active", "inactive"] = "active"
    sort_order: int = Field(default=0, ge=0, le=100000)

    @field_validator("title")
    @classmethod
    def normalize_question_topic_title(cls, value):
        normalized = normalize_taxonomy_display(value)
        if not normalized:
            raise ValueError("عنوان مبحث نباید خالی باشد.")
        return normalized


class ResourceCategoryInput(SEOInput):
    parent_id: int | None = Field(default=None, ge=1)
    track_scope: Literal["olympiad", "konkur"] | None = None
    field_scope: Literal["physics", "computer", "humanities", "mathematics", "experimental_sciences"] | None = None
    slug: str = Field(min_length=1, max_length=100, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=5000)
    status: Literal["active", "inactive"] = "active"
    sort_order: int = Field(default=0, ge=0, le=100000)

    @field_validator("title")
    @classmethod
    def normalize_category_title(cls, value):
        normalized = normalize_taxonomy_display(value)
        if not normalized:
            raise ValueError("عنوان دسته‌بندی نباید خالی باشد.")
        return normalized

    @model_validator(mode="after")
    def validate_category_scope(self):
        if self.field_scope is not None and self.track_scope is None:
            raise ValueError("تعیین گروه/رشته بدون مسیر آموزشی مجاز نیست.")
        if self.track_scope and self.field_scope:
            validate_resource_taxonomy(self.track_scope, self.field_scope)
        return self


class ResourceTopicInput(BaseModel):
    parent_topic_id: int | None = Field(default=None, ge=1)
    track_scope: Literal["olympiad", "konkur"] | None = None
    field_scope: Literal["physics", "computer", "humanities", "mathematics", "experimental_sciences"] | None = None
    slug: str = Field(min_length=1, max_length=100, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=5000)
    status: Literal["active", "inactive"] = "active"
    sort_order: int = Field(default=0, ge=0, le=100000)

    @field_validator("title")
    @classmethod
    def normalize_resource_topic_title(cls, value):
        normalized = normalize_taxonomy_display(value)
        if not normalized:
            raise ValueError("عنوان مبحث نباید خالی باشد.")
        return normalized

    @model_validator(mode="after")
    def validate_topic_scope(self):
        if self.field_scope is not None and self.track_scope is None:
            raise ValueError("تعیین گروه/رشته بدون مسیر آموزشی مجاز نیست.")
        if self.track_scope and self.field_scope:
            validate_resource_taxonomy(self.track_scope, self.field_scope)
        return self


class LearningResourceInput(SEOInput):
    slug: str = Field(min_length=1, max_length=160, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=1, max_length=240)
    description: str = Field(default="", max_length=10000)
    track: Literal["olympiad", "konkur"]
    field: Literal["physics", "computer", "humanities", "mathematics", "experimental_sciences"]
    topic: str | None = Field(default=None, max_length=160)
    category_id: int | None = Field(default=None, ge=1)
    category_ids: list[int] | None = Field(default=None, max_length=20)
    topic_ids: list[int] | None = Field(default=None, max_length=30)
    level: str | None = Field(default=None, max_length=40)
    audience: str | None = Field(default=None, max_length=80)
    round: str | None = Field(default=None, max_length=80)
    access_level: Literal["public", "restricted"] = "public"
    source_reference: str | None = Field(default=None, max_length=1000)
    source_owner: str | None = Field(default=None, max_length=200)
    license_name: str | None = Field(default=None, max_length=160)
    resource_kind: Literal["book", "pdf", "handout", "sample_question", "problem_set", "past_exam", "past_exam_answer", "solution"] = "book"
    year: int | None = Field(default=None, ge=1300, le=2200)
    stage: str | None = Field(default=None, max_length=80)
    exam_organization: str | None = Field(default=None, max_length=160)
    translator: str | None = Field(default=None, max_length=200)
    edition: str | None = Field(default=None, max_length=80)
    page_count: int | None = Field(default=None, ge=1, le=100000)
    cover_image_url: str | None = Field(default=None, max_length=1000)
    cover_image_alt: str | None = Field(default=None, max_length=250)
    resource_type: Literal["book", "pdf"] = "book"
    author: str | None = Field(default=None, max_length=200)
    publisher: str | None = Field(default=None, max_length=200)
    publication_year: int | None = Field(default=None, ge=1450, le=2200)
    isbn: str | None = Field(default=None, max_length=32)
    language: str | None = Field(default=None, max_length=40)
    publication_permission_status: Literal["unknown", "under_review", "approved", "rejected", "revoked"] = "unknown"
    permission_reference: str | None = Field(default=None, max_length=1000)
    permission_note: str | None = Field(default=None, max_length=3000)
    status: Literal["draft", "published"] = "draft"

    @field_validator("permission_reference", "source_reference")
    @classmethod
    def validate_permission_reference(cls, value):
        if value:
            parsed = urlsplit(value)
            if parsed.scheme != "https" or not parsed.netloc or parsed.username or parsed.password:
                raise ValueError("مرجع مجوز باید یک نشانی HTTPS معتبر باشد.")
        return value

    @model_validator(mode="after")
    def validate_resource_publication(self):
        validate_resource_taxonomy(self.track, self.field)
        if self.canonical_path and self.canonical_path != resource_item_path(self.track, self.field, self.slug):
            raise ValueError("Canonical منبع باید مسیر همین منبع باشد.")
        if self.status == "draft" and self.robots_index:
            raise ValueError("منبع پیش‌نویس نمی‌تواند قابل ایندکس باشد.")
        if self.access_level == "restricted" and self.robots_index:
            raise ValueError("منبع محدود نمی‌تواند قابل ایندکس باشد.")
        if self.category_ids is not None and len(set(self.category_ids)) != len(self.category_ids):
            raise ValueError("دسته‌بندی تکراری مجاز نیست.")
        if self.topic_ids is not None and len(set(self.topic_ids)) != len(self.topic_ids):
            raise ValueError("مبحث تکراری مجاز نیست.")
        if self.status == "published" and self.publication_permission_status != "approved":
            raise ValueError("انتشار کتاب/PDF بدون تأیید صریح مجوز مجاز نیست.")
        if self.publication_permission_status == "approved" and not (
            (self.permission_reference and self.permission_reference.strip())
            or (self.permission_note and self.permission_note.strip())
        ):
            raise ValueError("برای تأیید مجوز منبع باید مرجع یا یادداشت مستند ثبت شود.")
        if self.robots_index and self.publication_permission_status != "approved":
            raise ValueError("منبع بدون تأیید مجوز نمی‌تواند ایندکس شود.")
        return self


class ResourceAttachmentInput(BaseModel):
    display_title: str = Field(min_length=1, max_length=240)
    description: str = Field(default="", max_length=5000)
    attachment_kind: Literal["booklet", "answer_key", "solution", "supplement"] = "supplement"
    sort_order: int = Field(default=0, ge=0, le=100000)
    status: Literal["draft", "published"] = "draft"
    publication_permission_status: Literal["unknown", "under_review", "approved", "rejected", "revoked"] = "unknown"
    permission_reference: str | None = Field(default=None, max_length=1000)
    permission_note: str | None = Field(default=None, max_length=3000)
    pdf_title: str | None = Field(default=None, max_length=240)
    pdf_author: str | None = Field(default=None, max_length=200)
    pdf_subject: str | None = Field(default=None, max_length=320)
    pdf_keywords: list[str] = Field(default_factory=list, max_length=40)
    pdf_language: str | None = Field(default=None, max_length=40)

    @field_validator("permission_reference")
    @classmethod
    def validate_attachment_permission_reference(cls, value):
        if value:
            parsed = urlsplit(value)
            if parsed.scheme != "https" or not parsed.netloc or parsed.username or parsed.password:
                raise ValueError("مرجع مجوز باید یک نشانی HTTPS معتبر باشد.")
        return value

    @model_validator(mode="after")
    def validate_attachment_publication(self):
        if self.status == "published" and self.publication_permission_status != "approved":
            raise ValueError("انتشار ضمیمه بدون تأیید صریح مجوز مجاز نیست.")
        if self.publication_permission_status == "approved" and not (
            (self.permission_reference and self.permission_reference.strip())
            or (self.permission_note and self.permission_note.strip())
        ):
            raise ValueError("برای تأیید مجوز ضمیمه باید مرجع یا یادداشت مستند ثبت شود.")
        return self


class MediaReferenceInput(BaseModel):
    url: str = Field(min_length=1, max_length=1000)
    purpose: Literal["cover", "avatar", "pdf_cover", "question", "cms_image", "og_image"]
    alt_text: str | None = Field(default=None, max_length=250)
    caption: str | None = Field(default=None, max_length=300)
    is_decorative: bool = False
    sort_order: int = Field(default=0, ge=0, le=100000)

    @field_validator("url")
    @classmethod
    def validate_media_reference_url(cls, value):
        image_url_is_safe(value)
        return value


class MediaAssociationInput(BaseModel):
    owner_type: Literal["site_page", "article", "exam", "mentor", "tutor", "sample_question", "learning_resource"]
    owner_id: str = Field(min_length=1, max_length=80, pattern=r"^[1-9][0-9]*$")
    is_public: bool = False
    assets: list[MediaReferenceInput] = Field(default_factory=list, max_length=50)

    @model_validator(mode="after")
    def unique_media_reference_positions(self):
        keys = [(item.purpose, item.sort_order) for item in self.assets]
        if len(set(keys)) != len(keys):
            raise ValueError("جایگاه و نقش هر تصویر در یک محتوا باید یکتا باشد.")
        return self


class MediaAssetUpdate(BaseModel):
    display_name: str = Field(min_length=1, max_length=240)
    alt_text: str | None = Field(default=None, max_length=250)
    caption: str | None = Field(default=None, max_length=300)
    is_decorative: bool = False
    focal_x: float = Field(default=0.5, ge=0.0, le=1.0)
    focal_y: float = Field(default=0.5, ge=0.0, le=1.0)

    @field_validator("display_name")
    @classmethod
    def normalize_display_name(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("نام نمایشی رسانه الزامی است.")
        return value

    @field_validator("alt_text", "caption")
    @classmethod
    def normalize_media_copy(cls, value):
        return value.strip() if value and value.strip() else None


def image_url_is_safe(value: str | None) -> None:
    if not is_allowed_image_url(value):
        raise HTTPException(422, "نشانی تصویر باید رسانه داخلی یا HTTPS روی دامنه مجاز باشد.")
def seo_metadata_dict(row, *, include_focus_terms: bool = False):
    fields = (
        "seo_title", "seo_description", "canonical_path", "robots_index",
        "robots_follow", "og_title", "og_description", "og_image_url", "og_image_alt",
    )
    data = {key: getattr(row, key, None) for key in fields}
    data["seo_updated_at"] = getattr(row, "updated_at", None)
    if include_focus_terms:
        data["focus_terms"] = getattr(row, "focus_terms", []) or []
    return data


def page_dict(row, *, include_focus_terms: bool = False):
    data = {k: getattr(row, k) for k in ("id", "slug", "title", "description", "content", "sections", "layout", "image_url", "image_alt", "status", "updated_at")}
    data.update(seo_metadata_dict(row, include_focus_terms=include_focus_terms))
    return data


def public_page_dict(row, db: Session | None = None):
    """Expose only fields required to render a published CMS page."""
    data = {
        key: getattr(row, key)
        for key in ("slug", "title", "description", "content", "sections", "layout", "image_url", "image_alt")
    }
    data.update(seo_metadata_dict(row))
    if db is not None:
        image_urls = [row.image_url, row.og_image_url]
        image_urls.extend(
            section.get("image_url")
            for section in (row.sections or [])
            if isinstance(section, dict) and section.get("type") == "image"
        )
        data["media_assets"] = media_metadata_for_urls(db, image_urls, owner_type="site_page", owner_id=str(row.id))
    return data


def _article_timestamp(value):
    if value is None:
        return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


ARTICLE_CONTENT_FIELDS = (
    "slug", "title", "excerpt", "answer_summary", "key_takeaways", "body", "category", "tags", "track", "field",
    "author_name", "author_verified", "reviewer_name", "reviewer_verified", "content_owner", "sources", "reviewed_at",
    "cover_image_url", "cover_image_alt", "status",
)
EXAM_CONTENT_FIELDS = (
    "slug", "title", "description", "track", "field", "exam_type", "stage", "year",
    "session", "starts_at", "duration_minutes", "registration_url", "status", "results_published",
    "cover_image_url", "cover_image_alt",
)


def _has_content_changes(row, values: dict, fields: tuple[str, ...]) -> bool:
    return any(field in values and getattr(row, field, None) != values[field] for field in fields)


def _next_content_updated_at(previous):
    now = datetime.now(timezone.utc)
    if previous is not None:
        previous_utc = previous if previous.tzinfo is not None else previous.replace(tzinfo=timezone.utc)
        if now <= previous_utc:
            now = previous_utc + timedelta(microseconds=1)
    return now

def article_dict(row, *, include_focus_terms: bool = False):
    data = {
        key: getattr(row, key)
        for key in (
            "id", "slug", "title", "excerpt", "answer_summary", "key_takeaways", "body", "category", "tags",
            "track", "field", "author_name", "author_verified", "reviewer_name", "reviewer_verified",
            "content_owner", "sources", "reviewed_at", "cover_image_url", "cover_image_alt", "status",
        )
    }
    data["published_at"] = _article_timestamp(row.published_at)
    data["content_updated_at"] = _article_timestamp(row.content_updated_at)
    data["updated_at"] = _article_timestamp(row.updated_at)
    data.update(seo_metadata_dict(row, include_focus_terms=include_focus_terms))
    data["seo_updated_at"] = data["updated_at"]
    return data


def public_article_dict(row, db: Session | None = None):
    """Expose only published article fields; author attribution requires explicit editorial approval."""
    data = {
        key: getattr(row, key)
        for key in (
            "slug", "title", "excerpt", "answer_summary", "key_takeaways", "body", "category", "tags", "track", "field",
            "cover_image_url", "cover_image_alt",
        )
    }
    data["published_at"] = _article_timestamp(row.published_at)
    data["content_updated_at"] = _article_timestamp(row.content_updated_at)
    data["updated_at"] = _article_timestamp(row.updated_at)
    data["author_name"] = row.author_name if row.author_verified else None
    data["reviewer_name"] = row.reviewer_name if row.reviewer_verified else None
    data["reviewed_at"] = _article_timestamp(row.reviewed_at) if row.reviewer_verified else None
    data["sources"] = row.sources or []
    data.pop("content_owner", None)
    data.update(seo_metadata_dict(row))
    data["seo_updated_at"] = data["updated_at"]
    if db is not None:
        data["media_assets"] = media_metadata_for_urls(db, [row.cover_image_url, row.og_image_url], owner_type="article", owner_id=str(row.id))
    return data


def public_article_dicts(rows: list[models.Article], db: Session) -> list[dict]:
    media_by_owner = media_metadata_for_owners(db, [
        ("article", str(row.id), [row.cover_image_url, row.og_image_url]) for row in rows
    ])
    return [
        public_article_dict(
            row,
            db=None,
        ) | {"media_assets": media_by_owner.get(("article", str(row.id)), {})}
        for row in rows
    ]


def public_article_summary_dict(row, db: Session | None = None, media_assets: dict | None = None):
    """Small DTO for server-rendered archive and related-article cards."""
    data = {
        key: getattr(row, key)
        for key in (
            "slug", "title", "excerpt", "category", "track", "field",
            "cover_image_url", "cover_image_alt",
        )
    }
    data["published_at"] = _article_timestamp(row.published_at)
    data["content_updated_at"] = _article_timestamp(row.content_updated_at)
    data["updated_at"] = _article_timestamp(row.updated_at)
    data["author_name"] = row.author_name if row.author_verified else None
    if media_assets is not None:
        data["media_assets"] = media_assets
    elif db is not None:
        data["media_assets"] = media_metadata_for_urls(db, [row.cover_image_url], owner_type="article", owner_id=str(row.id))
    return data


def public_article_summary_dicts(rows: list[models.Article], db: Session) -> list[dict]:
    media_by_owner = media_metadata_for_owners(db, [
        ("article", str(row.id), [row.cover_image_url]) for row in rows
    ])
    return [
        public_article_summary_dict(row, media_assets=media_by_owner.get(("article", str(row.id)), {}))
        for row in rows
    ]


def exam_dict(row, *, include_focus_terms: bool = False):
    data = {k: getattr(row, k) for k in (
        "id", "slug", "title", "description", "track", "field", "exam_type", "stage",
        "year", "session", "starts_at", "duration_minutes", "registration_url", "status",
        "cover_image_url", "cover_image_alt", "results_published",
    )}
    data["published_at"] = _article_timestamp(row.published_at)
    data["content_updated_at"] = _article_timestamp(row.content_updated_at)
    data["updated_at"] = _article_timestamp(row.updated_at)
    data.update(seo_metadata_dict(row, include_focus_terms=include_focus_terms))
    return data


def public_exam_dict(row, db: Session | None = None, media_assets: dict | None = None):
    """Expose only editorially public exam details; never expose online exam data."""
    data = {
        key: getattr(row, key)
        for key in (
            "slug", "title", "description", "track", "field", "exam_type", "stage",
            "year", "session", "starts_at", "duration_minutes",
            "status", "cover_image_url", "cover_image_alt",
        )
    }
    data["published_at"] = _article_timestamp(row.published_at)
    data["content_updated_at"] = _article_timestamp(row.content_updated_at)
    data["updated_at"] = _article_timestamp(row.updated_at)
    data.update(seo_metadata_dict(row))
    data["seo_updated_at"] = data["updated_at"]
    if media_assets is not None:
        data["media_assets"] = media_assets
    elif db is not None:
        data["media_assets"] = media_metadata_for_urls(db, [row.cover_image_url, row.og_image_url], owner_type="exam", owner_id=str(row.id))
    return data


def public_exam_dicts(rows: list[models.Exam], db: Session) -> list[dict]:
    media_by_owner = media_metadata_for_owners(db, [
        ("exam", str(row.id), [row.cover_image_url, row.og_image_url]) for row in rows
    ])
    return [
        public_exam_dict(row, media_assets=media_by_owner.get(("exam", str(row.id)), {}))
        for row in rows
    ]





MEDIA_DIR = Path(os.getenv("MEDIA_DIR", "/data/media"))
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_IMAGE_PIXELS = 40_000_000
RESPONSIVE_IMAGE_WIDTHS = (320, 640, 960, 1280, 1600)
IMAGE_FORMATS = {
    "image/jpeg": ("JPEG", "jpg"),
    "image/png": ("PNG", "png"),
    "image/webp": ("WEBP", "webp"),
}


def _image_key_from_url(value: str | None) -> str | None:
    if not value:
        return None
    match = re.fullmatch(r"/api/content/media/([a-f0-9]{32}\.(?:jpg|png|webp))", value)
    return match.group(1) if match else None


def _media_file_path(storage_key: str | None) -> Path | None:
    if not storage_key or not re.fullmatch(r"[a-f0-9]{32}(?:-w[1-9][0-9]{1,4})?\.(?:jpg|png|webp)", storage_key):
        return None
    return MEDIA_DIR / storage_key


def media_metadata_for_urls(
    db: Session,
    urls: list[str | None],
    *,
    owner_type: str | None = None,
    owner_id: str | None = None,
) -> dict[str, dict]:
    """Return responsive metadata for public assets referenced by the requesting content."""
    url_to_key = {
        url: storage_key
        for url in dict.fromkeys(item for item in urls if isinstance(item, str) and item)
        if (storage_key := _image_key_from_url(url)) is not None
    }
    if not url_to_key:
        return {}

    assets = db.query(models.MediaAsset).filter(
        models.MediaAsset.storage_key.in_(set(url_to_key.values())),
        models.MediaAsset.status == "published",
    ).all()
    if not assets:
        return {}
    assets_by_key = {asset.storage_key: asset for asset in assets}
    asset_ids = [asset.id for asset in assets]

    references_query = db.query(models.MediaAssetReference).filter(
        models.MediaAssetReference.asset_id.in_(asset_ids),
        models.MediaAssetReference.is_public.is_(True),
    )
    if owner_type is not None:
        references_query = references_query.filter(models.MediaAssetReference.owner_type == owner_type)
    if owner_id is not None:
        references_query = references_query.filter(models.MediaAssetReference.owner_id == owner_id)
    references = references_query.order_by(models.MediaAssetReference.id).all()
    references_by_asset: dict[int, models.MediaAssetReference] = {}
    for reference in references:
        references_by_asset.setdefault(reference.asset_id, reference)

    variants = db.query(models.MediaAssetVariant).filter(
        models.MediaAssetVariant.asset_id.in_(asset_ids)
    ).order_by(models.MediaAssetVariant.asset_id, models.MediaAssetVariant.width).all()
    variants_by_asset: dict[int, list[models.MediaAssetVariant]] = {}
    for variant in variants:
        variants_by_asset.setdefault(variant.asset_id, []).append(variant)

    result: dict[str, dict] = {}
    for url, storage_key in url_to_key.items():
        asset = assets_by_key.get(storage_key)
        if asset is None:
            continue
        reference = references_by_asset.get(asset.id)
        if reference is None:
            continue
        result[url] = {
            "asset_id": asset.id,
            "display_name": asset.display_name,
            "mime_type": asset.mime_type,
            "size_bytes": asset.size_bytes,
            "width": asset.width,
            "height": asset.height,
            "alt_text": reference.alt_text or asset.alt_text,
            "caption": reference.caption or asset.caption,
            "is_decorative": reference.is_decorative,
            "focal_x": asset.focal_x,
            "focal_y": asset.focal_y,
            "variants": [
                {
                    "url": f"/api/content/media/{variant.storage_key}",
                    "mime_type": variant.mime_type,
                    "width": variant.width,
                    "height": variant.height,
                    "size_bytes": variant.size_bytes,
                }
                for variant in variants_by_asset.get(asset.id, [])
            ],
        }
    return result


def media_metadata_for_owners(
    db: Session,
    owners: list[tuple[str, str, list[str | None]]],
) -> dict[tuple[str, str], dict[str, dict]]:
    """Load public media metadata for many content owners in a bounded query set.

    Public list serializers use this helper instead of issuing three media
    queries for every card. Owner scoping is preserved so an asset referenced
    by one public record cannot leak metadata belonging to another record.
    """
    owner_urls: dict[tuple[str, str], dict[str, str]] = {}
    all_storage_keys: set[str] = set()
    for owner_type, owner_id, urls in owners:
        url_to_key = {
            url: storage_key
            for url in dict.fromkeys(item for item in urls if isinstance(item, str) and item)
            if (storage_key := _image_key_from_url(url)) is not None
        }
        owner_urls[(owner_type, owner_id)] = url_to_key
        all_storage_keys.update(url_to_key.values())
    if not all_storage_keys:
        return {key: {} for key in owner_urls}

    assets = db.query(models.MediaAsset).filter(
        models.MediaAsset.storage_key.in_(all_storage_keys),
        models.MediaAsset.status == "published",
    ).all()
    if not assets:
        return {key: {} for key in owner_urls}
    assets_by_key = {asset.storage_key: asset for asset in assets}
    asset_ids = [asset.id for asset in assets]
    owner_conditions = [
        and_(
            models.MediaAssetReference.owner_type == owner_type,
            models.MediaAssetReference.owner_id == owner_id,
        )
        for owner_type, owner_id in owner_urls
    ]
    references = db.query(models.MediaAssetReference).filter(
        models.MediaAssetReference.asset_id.in_(asset_ids),
        models.MediaAssetReference.is_public.is_(True),
        or_(*owner_conditions),
    ).order_by(models.MediaAssetReference.id).all()
    references_by_owner_asset: dict[tuple[str, str, int], models.MediaAssetReference] = {}
    for reference in references:
        key = (reference.owner_type, reference.owner_id, reference.asset_id)
        references_by_owner_asset.setdefault(key, reference)

    variants = db.query(models.MediaAssetVariant).filter(
        models.MediaAssetVariant.asset_id.in_(asset_ids)
    ).order_by(models.MediaAssetVariant.asset_id, models.MediaAssetVariant.width).all()
    variants_by_asset: dict[int, list[models.MediaAssetVariant]] = {}
    for variant in variants:
        variants_by_asset.setdefault(variant.asset_id, []).append(variant)

    result: dict[tuple[str, str], dict[str, dict]] = {}
    for owner_key, url_to_key in owner_urls.items():
        owner_type, owner_id = owner_key
        metadata: dict[str, dict] = {}
        for url, storage_key in url_to_key.items():
            asset = assets_by_key.get(storage_key)
            if asset is None:
                continue
            reference = references_by_owner_asset.get((owner_type, owner_id, asset.id))
            if reference is None:
                continue
            metadata[url] = {
                "asset_id": asset.id,
                "display_name": asset.display_name,
                "mime_type": asset.mime_type,
                "size_bytes": asset.size_bytes,
                "width": asset.width,
                "height": asset.height,
                "alt_text": reference.alt_text or asset.alt_text,
                "caption": reference.caption or asset.caption,
                "is_decorative": reference.is_decorative,
                "focal_x": asset.focal_x,
                "focal_y": asset.focal_y,
                "variants": [
                    {
                        "url": f"/api/content/media/{variant.storage_key}",
                        "mime_type": variant.mime_type,
                        "width": variant.width,
                        "height": variant.height,
                        "size_bytes": variant.size_bytes,
                    }
                    for variant in variants_by_asset.get(asset.id, [])
                ],
            }
        result[owner_key] = metadata
    return result

def _media_asset_admin_dict(asset: models.MediaAsset, db: Session):
    variants = db.query(models.MediaAssetVariant).filter_by(asset_id=asset.id).order_by(
        models.MediaAssetVariant.width
    ).all()
    references = db.query(models.MediaAssetReference).filter_by(asset_id=asset.id).order_by(
        models.MediaAssetReference.owner_type,
        models.MediaAssetReference.owner_id,
        models.MediaAssetReference.purpose,
        models.MediaAssetReference.sort_order,
    ).all()
    return {
        "id": asset.id,
        "url": f"/api/content/media/{asset.storage_key}",
        "preview_url": f"/api/content/admin/media/{asset.id}/preview",
        "original_filename": asset.original_filename,
        "display_name": asset.display_name,
        "mime_type": asset.mime_type,
        "size_bytes": asset.size_bytes,
        "width": asset.width,
        "height": asset.height,
        "alt_text": asset.alt_text,
        "caption": asset.caption,
        "is_decorative": asset.is_decorative,
        "focal_x": asset.focal_x,
        "focal_y": asset.focal_y,
        "status": asset.status,
        "created_at": _article_timestamp(asset.created_at),
        "variants": [
            {
                "url": f"/api/content/media/{variant.storage_key}",
                "mime_type": variant.mime_type,
                "width": variant.width,
                "height": variant.height,
                "size_bytes": variant.size_bytes,
            }
            for variant in variants
        ],
        "references": [
            {
                "owner_type": item.owner_type,
                "owner_id": item.owner_id,
                "purpose": item.purpose,
                "alt_text": item.alt_text,
                "caption": item.caption,
                "is_decorative": item.is_decorative,
                "is_public": item.is_public,
                "sort_order": item.sort_order,
            }
            for item in references
        ],
    }


def _normalize_uploaded_image(content: bytes, declared_mime: str):
    expected_format, extension = IMAGE_FORMATS[declared_mime]
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(content)) as probe:
                if probe.format != expected_format:
                    raise ValueError("محتوای فایل با MIME اعلام‌شده مطابقت ندارد.")
                if getattr(probe, "n_frames", 1) != 1:
                    raise ValueError("تصویر متحرک پشتیبانی نمی‌شود؛ یک تصویر ثابت بارگذاری کنید.")
                if probe.width < 1 or probe.height < 1 or probe.width * probe.height > MAX_IMAGE_PIXELS:
                    raise OverflowError("ابعاد تصویر از سقف مجاز پردازش بیشتر است.")
                probe.verify()

            with Image.open(BytesIO(content)) as source:
                image = ImageOps.exif_transpose(source)
                image.load()
                width, height = image.size
                if width < 1 or height < 1 or width * height > MAX_IMAGE_PIXELS:
                    raise OverflowError("ابعاد تصویر از سقف مجاز پردازش بیشتر است.")
                has_alpha = "A" in image.getbands() or "transparency" in image.info
                normalized = image.convert("RGBA" if has_alpha else "RGB")

                original_buffer = BytesIO()
                if expected_format == "JPEG":
                    normalized.convert("RGB").save(
                        original_buffer, format="JPEG", quality=92, optimize=True, progressive=True
                    )
                elif expected_format == "PNG":
                    normalized.save(original_buffer, format="PNG", optimize=True)
                else:
                    normalized.save(original_buffer, format="WEBP", quality=92, method=6)
                original_bytes = original_buffer.getvalue()

                variants = []
                for target_width in RESPONSIVE_IMAGE_WIDTHS:
                    if target_width >= width:
                        continue
                    target_height = max(1, round(height * target_width / width))
                    resized = normalized.resize(
                        (target_width, target_height), Image.Resampling.LANCZOS
                    )
                    variant_buffer = BytesIO()
                    resized.save(variant_buffer, format="WEBP", quality=82, method=6)
                    variants.append({
                        "width": target_width,
                        "height": target_height,
                        "content": variant_buffer.getvalue(),
                        "mime_type": "image/webp",
                    })
                return {
                    "extension": extension,
                    "mime_type": declared_mime,
                    "width": width,
                    "height": height,
                    "original": original_bytes,
                    "variants": variants,
                }
    except OverflowError as exc:
        raise HTTPException(413, str(exc)) from exc
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise HTTPException(415, "ساختار تصویر معتبر یا قابل پردازش نیست.") from exc


def _remove_media_files(storage_keys: list[str]):
    for storage_key in storage_keys:
        path = _media_file_path(storage_key)
        if path is not None:
            path.unlink(missing_ok=True)


def _reconcile_media_asset_status(db: Session, asset_ids: set[int], files_to_remove: list[str]):
    for asset_id in asset_ids:
        asset = db.get(models.MediaAsset, asset_id)
        if asset is None:
            continue
        references = db.query(models.MediaAssetReference).filter_by(asset_id=asset_id).all()
        if any(item.is_public for item in references):
            asset.status = "published"
        elif references:
            asset.status = "draft"
        else:
            variants = db.query(models.MediaAssetVariant).filter_by(asset_id=asset_id).all()
            files_to_remove.extend([asset.storage_key, *[item.storage_key for item in variants]])
            db.delete(asset)


@app.post("/admin/media", status_code=201)
async def upload_media(
    file: UploadFile = File(...),
    display_name: str | None = Form(None),
    alt_text: str | None = Form(None),
    caption: str | None = Form(None),
    is_decorative: bool = Form(False),
    admin: dict = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Validate, normalize and register a raster image; PDF uploads use separate endpoints."""
    if file.content_type not in IMAGE_FORMATS:
        raise HTTPException(415, "فقط تصویرهای JPEG، PNG و WebP پذیرفته می‌شوند.")
    if len(display_name or "") > 240 or len(alt_text or "") > 250 or len(caption or "") > 300:
        raise HTTPException(422, "مشخصات متنی رسانه بیش از حد مجاز است.")
    content = await file.read(MAX_IMAGE_BYTES + 1)
    if len(content) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "حجم تصویر نباید بیشتر از ۵ مگابایت باشد.")
    normalized = _normalize_uploaded_image(content, file.content_type)
    raw_name = Path((file.filename or "image").replace("\\", "/")).name
    original_filename = re.sub(r"[\x00-\x1f\x7f]", "", raw_name).strip()[:255] or "image"
    display = (display_name or Path(original_filename).stem).strip()[:240] or "تصویر"
    storage_key = f"{uuid4().hex}.{normalized['extension']}"
    variant_keys = []
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    files_written = []
    original_path = _media_file_path(storage_key)
    if original_path is None:
        raise HTTPException(500, "مسیر ذخیره‌سازی رسانه معتبر نیست.")
    try:
        original_path.write_bytes(normalized["original"])
        files_written.append(storage_key)
        asset = models.MediaAsset(
            storage_key=storage_key,
            original_filename=original_filename,
            display_name=display,
            mime_type=normalized["mime_type"],
            size_bytes=len(normalized["original"]),
            width=normalized["width"],
            height=normalized["height"],
            alt_text=(alt_text or "").strip() or None,
            caption=(caption or "").strip() or None,
            is_decorative=is_decorative,
            status="draft",
            uploaded_by_admin_id=admin["id"],
        )
        db.add(asset)
        db.flush()
        for item in normalized["variants"]:
            variant_key = f"{uuid4().hex}.webp"
            # The derivative keeps a unique immutable name so it cannot collide with a prior upload.
            variant_path = _media_file_path(variant_key)
            if variant_path is None:
                raise RuntimeError("invalid image variant key")
            variant_path.write_bytes(item["content"])
            files_written.append(variant_key)
            variant = models.MediaAssetVariant(
                asset_id=asset.id,
                storage_key=variant_key,
                size_bytes=len(item["content"]),
                width=item["width"],
                height=item["height"],
                mime_type=item["mime_type"],
            )
            db.add(variant)
        db.commit()
        db.refresh(asset)
    except Exception:
        db.rollback()
        _remove_media_files(files_written)
        raise
    return _media_asset_admin_dict(asset, db)


@app.get("/admin/media")
def admin_media_library(db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    rows = db.query(models.MediaAsset).order_by(models.MediaAsset.created_at.desc(), models.MediaAsset.id.desc()).all()
    return [_media_asset_admin_dict(row, db) for row in rows]


@app.get("/admin/media/{asset_id}/preview")
def preview_admin_media(asset_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    asset = db.get(models.MediaAsset, asset_id)
    if asset is None:
        raise HTTPException(404, "media asset not found")
    path = _media_file_path(asset.storage_key)
    if path is None or not path.is_file():
        raise HTTPException(404, "media file not found")
    return FileResponse(
        path, media_type=asset.mime_type,
        headers={
            "X-Robots-Tag": "noindex, nofollow, noarchive",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store, max-age=0",
            "Referrer-Policy": "no-referrer",
        },
    )


@app.get("/media/metadata")
def public_media_metadata(
    urls: list[str] = Query(default=[], alias="url"),
    db: Session = Depends(get_db),
):
    if len(urls) > 40:
        raise HTTPException(422, "تعداد نشانی‌های رسانه بیش از حد مجاز است.")
    return media_metadata_for_urls(db, urls)


@app.get("/media/metadata/owners")
def public_people_media_metadata(
    owner_type: Literal["mentor", "tutor"],
    owner_id: list[int] = Query(default=[]),
    urls: list[str] = Query(default=[], alias="url"),
    db: Session = Depends(get_db),
):
    """Return media metadata separately for each public mentor/tutor owner."""
    if (
        not owner_id
        or len(owner_id) > 50
        or any(value < 1 for value in owner_id)
        or len(set(owner_id)) != len(owner_id)
    ):
        raise HTTPException(422, "فهرست شناسه مالکان رسانه معتبر نیست.")
    if len(urls) > 40:
        raise HTTPException(422, "تعداد نشانی‌های رسانه بیش از حد مجاز است.")
    unique_urls = list(dict.fromkeys(urls))
    media_by_owner = media_metadata_for_owners(db, [
        (owner_type, str(identifier), unique_urls) for identifier in owner_id
    ])
    return {
        str(identifier): media_by_owner.get((owner_type, str(identifier)), {})
        for identifier in owner_id
    }


@app.get("/media/{filename}")
def get_media(filename: str, db: Session = Depends(get_db)):
    if not re.fullmatch(r"[a-f0-9]{32}(?:-w[1-9][0-9]{1,4})?\.(jpg|png|webp)", filename):
        raise HTTPException(404, "media not found")
    asset = db.query(models.MediaAsset).filter_by(storage_key=filename).first()
    variant = None
    if asset is None:
        variant = db.query(models.MediaAssetVariant).filter_by(storage_key=filename).first()
        if variant is not None:
            asset = db.get(models.MediaAsset, variant.asset_id)
    if asset is not None:
        if asset.status != "published" or not db.query(models.MediaAssetReference.id).filter_by(asset_id=asset.id, is_public=True).first():
            raise HTTPException(404, "media not found")
        media_type = variant.mime_type if variant else asset.mime_type
    else:
        # Legacy, UUID-named files remain readable during the registry rollout.
        if not re.fullmatch(r"[a-f0-9]{32}\.(jpg|png|webp)", filename):
            raise HTTPException(404, "media not found")
        media_type = {"jpg": "image/jpeg", "png": "image/png", "webp": "image/webp"}[filename.rsplit(".", 1)[1]]
    path = _media_file_path(filename)
    if path is None or not path.is_file():
        raise HTTPException(404, "media not found")
    return FileResponse(
        path, media_type=media_type,
        headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=31536000, immutable",
        },
    )


@app.put("/admin/media/{asset_id}")
def update_admin_media(asset_id: int, payload: MediaAssetUpdate, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    asset = db.get(models.MediaAsset, asset_id)
    if asset is None:
        raise HTTPException(404, "media asset not found")
    references = db.query(models.MediaAssetReference).filter_by(asset_id=asset_id, is_public=True).all()
    if any(
        not reference.is_decorative
        and not (reference.alt_text or "").strip()
        and not (payload.alt_text or "").strip()
        for reference in references
    ):
        raise HTTPException(422, "برای هر اتصال عمومیِ غیرتزئینی باید Alt اختصاصی یا متن جایگزین پیش‌فرض ثبت شود.")
    # These are asset-level defaults. Per-content Alt, Caption and decorative state
    # remain on MediaAssetReference and must not be overwritten when the asset changes.
    asset.display_name = payload.display_name
    asset.alt_text = payload.alt_text
    asset.caption = payload.caption
    asset.is_decorative = payload.is_decorative
    asset.focal_x = payload.focal_x
    asset.focal_y = payload.focal_y
    db.commit()
    db.refresh(asset)
    return _media_asset_admin_dict(asset, db)


@app.post("/admin/media/associate")
def associate_admin_media(payload: MediaAssociationInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    affected_ids = {
        row.asset_id for row in db.query(models.MediaAssetReference).filter_by(
            owner_type=payload.owner_type, owner_id=payload.owner_id
        ).all()
    }
    db.query(models.MediaAssetReference).filter_by(
        owner_type=payload.owner_type, owner_id=payload.owner_id
    ).delete(synchronize_session=False)
    db.flush()
    linked = 0
    for item in payload.assets:
        if payload.is_public and not item.is_decorative and not (item.alt_text or "").strip():
            raise HTTPException(422, "برای تصویر محتوایی عمومی متن جایگزین توصیفی لازم است؛ در غیر این صورت آن را صریحاً تزئینی علامت بزنید.")
        storage_key = _image_key_from_url(item.url)
        if storage_key is None:
            continue
        asset = db.query(models.MediaAsset).filter_by(storage_key=storage_key).first()
        if asset is None:
            # Previously uploaded UUID files stay valid as legacy media; they cannot be registered retroactively without file inspection.
            continue
        affected_ids.add(asset.id)
        db.add(models.MediaAssetReference(
            asset_id=asset.id,
            owner_type=payload.owner_type,
            owner_id=payload.owner_id,
            purpose=item.purpose,
            alt_text=(item.alt_text or "").strip() or None,
            caption=(item.caption or "").strip() or None,
            is_decorative=item.is_decorative,
            is_public=payload.is_public,
            sort_order=item.sort_order,
        ))
        linked += 1
    db.flush()
    files_to_remove: list[str] = []
    _reconcile_media_asset_status(db, affected_ids, files_to_remove)
    db.commit()
    _remove_media_files(files_to_remove)
    return {"linked": linked, "owner_type": payload.owner_type, "owner_id": payload.owner_id}


@app.delete("/admin/media/owner/{owner_type}/{owner_id}")
def delete_admin_media_owner(
    owner_type: Literal["site_page", "article", "exam", "mentor", "tutor", "sample_question", "learning_resource"],
    owner_id: str,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    if not re.fullmatch(r"[1-9][0-9]{0,79}", owner_id):
        raise HTTPException(422, "شناسه محتوای رسانه معتبر نیست.")
    refs = db.query(models.MediaAssetReference).filter_by(owner_type=owner_type, owner_id=owner_id).all()
    affected_ids = {row.asset_id for row in refs}
    db.query(models.MediaAssetReference).filter_by(owner_type=owner_type, owner_id=owner_id).delete(synchronize_session=False)
    files_to_remove: list[str] = []
    _reconcile_media_asset_status(db, affected_ids, files_to_remove)
    db.commit()
    _remove_media_files(files_to_remove)
    return {"removed_references": len(refs)}


@app.delete("/admin/media/{asset_id}")
def delete_admin_media(asset_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    asset = db.get(models.MediaAsset, asset_id)
    if asset is None:
        raise HTTPException(404, "media asset not found")
    if db.query(models.MediaAssetReference.id).filter_by(asset_id=asset_id).first():
        raise HTTPException(409, "ابتدا تصویر را از تمام محتواهای متصل حذف یا جایگزین کنید.")
    variants = db.query(models.MediaAssetVariant).filter_by(asset_id=asset_id).all()
    files_to_remove = [asset.storage_key, *[item.storage_key for item in variants]]
    db.delete(asset)
    db.commit()
    _remove_media_files(files_to_remove)
    return {"deleted": True}




@app.get("/redirects/resolve")
def resolve_url_redirect(path: str = Query(..., min_length=2, max_length=512), db: Session = Depends(get_db)):
    row = db.query(models.UrlRedirect).filter_by(source_path=path).first()
    if row is None:
        raise HTTPException(404, "redirect not found")
    return {"target_path": row.target_path, "status_code": 301}


@app.get("/admin/redirects")
def admin_url_redirects(db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    rows = db.query(models.UrlRedirect).order_by(models.UrlRedirect.id.desc()).all()
    return [redirect_dict(row) for row in rows]


@app.post("/admin/redirects", status_code=201)
def create_url_redirect(payload: RedirectInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = add_url_redirect(db, payload.source_path, payload.target_path)
    db.commit()
    db.refresh(row)
    return redirect_dict(row)


@app.delete("/admin/redirects/{redirect_id}")
def delete_url_redirect(redirect_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.UrlRedirect, redirect_id)
    if row is None:
        raise HTTPException(404, "redirect not found")
    db.delete(row)
    db.commit()
    return {"deleted": True}


@app.get("/pages")
def public_pages(db: Session = Depends(get_db)):
    return [public_page_dict(x, db=db) for x in db.query(models.SitePage).filter_by(status="published").order_by(models.SitePage.title).all()]


@app.get("/pages/{slug}")
def public_page(slug: str, db: Session = Depends(get_db)):
    row = db.query(models.SitePage).filter_by(slug=slug, status="published").first()
    if not row:
        raise HTTPException(404, "page not found")
    return public_page_dict(row, db=db)


@app.get("/articles")
def public_articles(
    q: str | None = Query(default=None, max_length=100),
    category: str | None = Query(default=None, max_length=80),
    track: str | None = None,
    field: str | None = None,
    archive: bool = False,
    offset: int = Query(default=0, ge=0, le=MAX_PUBLIC_PAGE_OFFSET),
    limit: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
):
    if track is not None and track not in {"olympiad", "konkur"}:
        raise HTTPException(422, "مسیر آموزشی مقاله معتبر نیست.")
    valid_fields = {"physics", "computer", "humanities", "mathematics", "experimental_sciences"}
    if field is not None and field not in valid_fields:
        raise HTTPException(422, "گروه/رشته مقاله معتبر نیست.")
    if track == "olympiad" and field is not None and field not in {"physics", "computer"}:
        raise HTTPException(422, "ترکیب مسیر آموزشی و گروه/رشته معتبر نیست.")
    if track == "konkur" and field is not None and field not in {"humanities", "mathematics", "experimental_sciences"}:
        raise HTTPException(422, "ترکیب مسیر آموزشی و گروه/رشته معتبر نیست.")

    query = db.query(models.Article).filter_by(status="published")
    if category:
        query = query.filter(models.Article.category == category.strip())
    if track:
        query = query.filter(models.Article.track == track)
    if field:
        query = query.filter(models.Article.field == field)
    query = _apply_public_search(query, q, models.Article.title, models.Article.excerpt, models.Article.body)

    ordering = (models.Article.published_at.desc(), models.Article.id.desc())
    if not archive:
        # Keep the legacy array contract bounded for old internal callers.
        rows = query.order_by(*ordering).limit(limit).all()
        return public_article_dicts(rows, db)

    total = query.count()
    rows = query.order_by(*ordering).offset(offset).limit(limit).all()
    categories_query = db.query(
        models.Article.category, func.count(models.Article.id)
    ).filter_by(status="published")
    if track:
        categories_query = categories_query.filter(models.Article.track == track)
    if field:
        categories_query = categories_query.filter(models.Article.field == field)
    categories = [
        {"name": name, "count": count}
        for name, count in categories_query.group_by(models.Article.category).order_by(models.Article.category).all()
    ]
    return {
        "items": public_article_summary_dicts(rows, db),
        "total": total,
        "offset": offset,
        "limit": limit,
        "page": (offset // limit) + 1,
        "page_size": limit,
        "pages": (total + limit - 1) // limit,
        "categories": categories,
    }

@app.get("/articles/{slug}/related")
def public_related_articles(
    slug: str,
    limit: int = Query(default=3, ge=1, le=6),
    db: Session = Depends(get_db),
):
    article = db.query(models.Article).filter_by(slug=slug, status="published").first()
    if not article:
        raise HTTPException(404, "article not found")
    query = db.query(models.Article).filter(
        models.Article.status == "published",
        models.Article.id != article.id,
    )
    if article.track and article.field:
        query = query.filter(
            models.Article.track == article.track,
            models.Article.field == article.field,
        )
    else:
        query = query.filter(models.Article.category == article.category)
    rows = query.order_by(models.Article.published_at.desc(), models.Article.id.desc()).limit(limit).all()
    return public_article_summary_dicts(rows, db)


@app.get("/articles/{slug}")
def public_article(slug: str, db: Session = Depends(get_db)):
    row = db.query(models.Article).filter_by(slug=slug, status="published").first()
    if not row:
        raise HTTPException(404, "article not found")
    return public_article_dict(row, db=db)


PUBLIC_EXAM_STATUSES = ("published", "upcoming", "closed", "completed")


@app.get("/exams")
def public_exams(
    track: Literal["olympiad", "konkur"] | None = None,
    field: Literal["physics", "computer", "humanities", "mathematics", "experimental_sciences"] | None = None,
    status: str | None = None,
    q: str | None = Query(default=None, max_length=120),
    page: int | None = Query(default=None, ge=1, le=10000),
    page_size: int | None = Query(default=None, ge=1, le=100),
    db: Session = Depends(get_db),
):
    if field and track:
        valid_fields = {
            "olympiad": {"physics", "computer"},
            "konkur": {"humanities", "mathematics", "experimental_sciences"},
        }
        if field not in valid_fields[track]:
            raise HTTPException(422, "ترکیب مسیر آموزشی و گروه/رشته معتبر نیست.")
    query = db.query(models.Exam).filter(models.Exam.status.in_(PUBLIC_EXAM_STATUSES))
    if track:
        query = query.filter(models.Exam.track == track)
    if field:
        query = query.filter(models.Exam.field == field)
    if status:
        if status == "registering":
            query = query.filter(models.Exam.status.in_(("published", "upcoming")))
        elif status in PUBLIC_EXAM_STATUSES:
            query = query.filter(models.Exam.status == status)
        else:
            raise HTTPException(422, "وضعیت آزمون معتبر نیست.")
    query = _apply_public_search(query, q, models.Exam.title, models.Exam.description, models.Exam.stage)
    ordering = query.order_by(models.Exam.id.desc())
    if page is None and page_size is None:
        return public_exam_dicts(ordering.limit(20).all(), db)
    current_page = page or 1
    current_size = page_size or 20
    validate_public_pagination(current_page, current_size)
    total = query.count()
    rows = ordering.offset((current_page - 1) * current_size).limit(current_size).all()
    return {
        "items": public_exam_dicts(rows, db),
        "total": total,
        "page": current_page,
        "page_size": current_size,
        "pages": (total + current_size - 1) // current_size,
    }

@app.get("/exams/{slug}")
def public_exam_detail(slug: str, db: Session = Depends(get_db)):
    if len(slug) > 160 or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
        raise HTTPException(404, "exam not found")
    row = db.query(models.Exam).filter_by(slug=slug).first()
    if row is None or row.status not in PUBLIC_EXAM_STATUSES:
        raise HTTPException(404, "exam not found")
    return public_exam_dict(row, db=db)


@app.get("/admin/pages")
def admin_pages(db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    return [page_dict(x, include_focus_terms=True) for x in db.query(models.SitePage).order_by(models.SitePage.id.desc()).all()]


@app.get("/admin/pages/by-slug/{slug}/preview")
def preview_admin_page(
    slug: str,
    response: Response,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    """Return a CMS page for an authenticated, non-cacheable editorial preview."""
    if len(slug) > 120 or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
        raise HTTPException(404, "page not found")

    response.headers["Cache-Control"] = "private, no-store, max-age=0"
    response.headers["Pragma"] = "no-cache"
    response.headers["Vary"] = "Cookie"
    response.headers["X-Robots-Tag"] = "noindex, nofollow, noarchive"
    response.headers["Referrer-Policy"] = "no-referrer"

    row = db.query(models.SitePage).filter_by(slug=slug).first()
    if not row:
        raise HTTPException(404, "page not found")
    return page_dict(row)


@app.post("/admin/pages", status_code=201)
def create_page(payload: PageInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    image_url_is_safe(payload.image_url)
    if db.query(models.SitePage).filter_by(slug=payload.slug).first():
        raise HTTPException(409, "این شناسه صفحه قبلاً استفاده شده است.")
    row = models.SitePage(**payload.model_dump())
    db.add(row); db.commit(); db.refresh(row)
    return page_dict(row, include_focus_terms=True)


@app.put("/admin/pages/{page_id}")
def update_page(page_id: int, payload: PageInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    image_url_is_safe(payload.image_url)
    row = db.get(models.SitePage, page_id)
    if not row:
        raise HTTPException(404, "page not found")
    conflict = db.query(models.SitePage).filter(models.SitePage.slug == payload.slug, models.SitePage.id != page_id).first()
    if conflict:
        raise HTTPException(409, "این شناسه صفحه قبلاً استفاده شده است.")
    old_slug = row.slug
    was_public = row.status == "published" and payload.status == "published"
    for key, value in payload.model_dump().items(): setattr(row, key, value)
    if was_public and old_slug != row.slug:
        add_url_redirect(db, f"/pages/{old_slug}", f"/pages/{row.slug}", flatten_existing=True)
    db.commit(); db.refresh(row)
    return page_dict(row, include_focus_terms=True)


@app.delete("/admin/pages/{page_id}")
def delete_page(page_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.SitePage, page_id)
    if not row:
        raise HTTPException(404, "page not found")
    db.delete(row); db.commit()
    return {"deleted": True}


@app.get("/admin/articles")
def admin_articles(db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    return [article_dict(x, include_focus_terms=True) for x in db.query(models.Article).order_by(models.Article.id.desc()).all()]


@app.post("/admin/articles", status_code=201)
def create_article(payload: ArticleInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    image_url_is_safe(payload.cover_image_url)
    if db.query(models.Article).filter_by(slug=payload.slug).first():
        raise HTTPException(409, "این شناسه مقاله قبلاً استفاده شده است.")
    data = payload.model_dump()
    if data["status"] == "published":
        now = datetime.now(timezone.utc)
        data["published_at"] = now
        data["content_updated_at"] = now
    row = models.Article(**data)
    db.add(row); db.commit(); db.refresh(row)
    return article_dict(row, include_focus_terms=True)


@app.put("/admin/articles/{article_id}")
def update_article(article_id: int, payload: ArticleInput, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    image_url_is_safe(payload.cover_image_url)
    row = db.get(models.Article, article_id)
    if not row: raise HTTPException(404, "article not found")
    conflict = db.query(models.Article).filter(models.Article.slug == payload.slug, models.Article.id != article_id).first()
    if conflict: raise HTTPException(409, "این شناسه مقاله قبلاً استفاده شده است.")
    old_slug = row.slug
    was_public = row.status == "published" and payload.status == "published"
    data = payload.model_dump()
    first_publication = data["status"] == "published" and row.published_at is None
    has_editorial_changes = _has_content_changes(row, data, ARTICLE_CONTENT_FIELDS)
    if has_editorial_changes:
        snapshot = {}
        for field in ARTICLE_CONTENT_FIELDS:
            value = getattr(row, field, None)
            snapshot[field] = _article_timestamp(value) if isinstance(value, datetime) else value
        db.add(models.ArticleRevision(
            article_id=row.id,
            editor_id=admin["id"],
            snapshot=snapshot,
        ))
    if first_publication:
        data["published_at"] = datetime.now(timezone.utc)
        data["content_updated_at"] = data["published_at"]
    elif has_editorial_changes:
        data["content_updated_at"] = _next_content_updated_at(row.content_updated_at)
    for key, value in data.items(): setattr(row, key, value)
    if was_public and old_slug != row.slug:
        add_url_redirect(db, f"/blog/{old_slug}", f"/blog/{row.slug}", flatten_existing=True)
    db.commit(); db.refresh(row)
    return article_dict(row, include_focus_terms=True)


@app.get("/admin/articles/{article_id}/revisions")
def admin_article_revisions(article_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    if not db.get(models.Article, article_id):
        raise HTTPException(404, "article not found")
    revisions = (
        db.query(models.ArticleRevision)
        .filter(models.ArticleRevision.article_id == article_id)
        .order_by(models.ArticleRevision.created_at.desc(), models.ArticleRevision.id.desc())
        .all()
    )
    return [{
        "id": revision.id,
        "article_id": revision.article_id,
        "editor_id": revision.editor_id,
        "snapshot": revision.snapshot,
        "created_at": _article_timestamp(revision.created_at),
    } for revision in revisions]


@app.delete("/admin/articles/{article_id}")
def delete_article(article_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.Article, article_id)
    if not row:
        raise HTTPException(404, "article not found")
    db.delete(row); db.commit()
    return {"deleted": True}


@app.get("/admin/exams")
def admin_exams(db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    return [exam_dict(x, include_focus_terms=True) for x in db.query(models.Exam).order_by(models.Exam.id.desc()).all()]


@app.post("/admin/exams", status_code=201)
def create_exam(payload: ExamInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    image_url_is_safe(payload.cover_image_url)
    if db.query(models.Exam).filter_by(slug=payload.slug).first(): raise HTTPException(409, "این شناسه آزمون قبلاً استفاده شده است.")
    values = payload.model_dump()
    if values["status"] != "draft":
        now = datetime.now(timezone.utc)
        values["published_at"] = now
        values["content_updated_at"] = now
    row = models.Exam(**values)
    db.add(row); db.commit(); db.refresh(row)
    return exam_dict(row, include_focus_terms=True)


@app.put("/admin/exams/{exam_id}")
def update_exam(exam_id: int, payload: ExamInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    image_url_is_safe(payload.cover_image_url)
    row = db.get(models.Exam, exam_id)
    if not row: raise HTTPException(404, "exam not found")
    conflict = db.query(models.Exam).filter(models.Exam.slug == payload.slug, models.Exam.id != exam_id).first()
    if conflict: raise HTTPException(409, "این شناسه آزمون قبلاً استفاده شده است.")
    old_slug = row.slug
    was_public = row.status != "draft" and payload.status != "draft"
    values = payload.model_dump()
    first_publication = row.status == "draft" and values["status"] != "draft" and row.published_at is None
    if first_publication:
        row.published_at = datetime.now(timezone.utc)
        row.content_updated_at = row.published_at
    elif _has_content_changes(row, values, EXAM_CONTENT_FIELDS):
        row.content_updated_at = _next_content_updated_at(row.content_updated_at)
    for key, value in values.items(): setattr(row, key, value)
    if was_public and old_slug != row.slug:
        add_url_redirect(db, f"/exams/{old_slug}", f"/exams/{row.slug}", flatten_existing=True)
    db.commit(); db.refresh(row)
    return exam_dict(row, include_focus_terms=True)


@app.delete("/admin/exams/{exam_id}")
def delete_exam(exam_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.Exam, exam_id)
    if not row:
        raise HTTPException(404, "exam not found")
    db.delete(row); db.commit()
    return {"deleted": True}


async def require_student(request: Request) -> dict:
    headers = {}
    if request.headers.get("cookie"):
        headers["Cookie"] = request.headers["cookie"]
    if request.headers.get("authorization"):
        headers["Authorization"] = request.headers["authorization"]
    if not headers:
        raise HTTPException(401, "برای استفاده از آزمون‌ها وارد حساب دانش‌آموزی شوید.")
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            response = await client.get(
                settings.auth_internal_url.rstrip("/") + "/student/me",
                headers=headers,
            )
    except httpx.RequestError as exc:
        raise HTTPException(503, "سرویس احراز هویت در دسترس نیست.") from exc
    if response.status_code == 401:
        raise HTTPException(401, "نشست دانش‌آموزی معتبر نیست؛ دوباره وارد شوید.")
    if response.status_code != 200:
        raise HTTPException(503, "اعتبارسنجی حساب دانش‌آموزی انجام نشد.")
    try:
        student = response.json()
    except ValueError as exc:
        raise HTTPException(503, "پاسخ سرویس احراز هویت معتبر نیست.") from exc
    if (
        not isinstance(student, dict)
        or not isinstance(student.get("id"), int)
        or student.get("field") not in {"physics", "computer"}
    ):
        raise HTTPException(503, "اطلاعات حساب دانش‌آموزی کامل نیست.")
    if student.get("phone_verified") is not True or student.get("guardian_consent") is not True:
        raise HTTPException(403, "برای شرکت در آزمون، تأیید شماره و رضایت سرپرست را تکمیل کنید.")
    return student


def require_content_same_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    parsed = urlsplit(origin or "")
    host = request.headers.get("x-forwarded-host") or request.headers.get("host", "")
    scheme = request.headers.get("x-forwarded-proto") or request.url.scheme
    if (
        parsed.scheme not in {"http", "https"}
        or not parsed.netloc
        or parsed.path not in ("", "/")
        or parsed.query or parsed.fragment
        or parsed.username or parsed.password
        or f"{parsed.scheme}://{parsed.netloc}".lower() != f"{scheme}://{host}".lower()
    ):
        raise HTTPException(403, "درخواست باید از همان وب‌سایت چکاد ارسال شود.")


def student_exam_dict(exam, registration):
    return {
        **exam_dict(exam),
        "registration_status": registration.status if registration else None,
        "is_registered": bool(registration and registration.status == "registered"),
        "can_register": exam.status in {"published", "upcoming"},
        "registered_at": registration.registered_at if registration and registration.status == "registered" else None,
    }


@app.get("/student/exams")
def student_exams(
    student: dict = Depends(require_student),
    db: Session = Depends(get_db),
):
    exams = (
        db.query(models.Exam)
        .filter(
            models.Exam.track == "olympiad",
            models.Exam.field == student["field"],
            models.Exam.status.in_(("published", "upcoming", "closed", "completed")),
        )
        .order_by(models.Exam.id.desc())
        .all()
    )
    registrations = {
        row.exam_id: row
        for row in db.query(models.ExamRegistration)
        .filter_by(student_auth_id=student["id"])
        .all()
    }
    return {
        "items": [student_exam_dict(exam, registrations.get(exam.id)) for exam in exams],
        "total": len(exams),
    }


@app.post("/student/exams/{exam_id}/register", status_code=201)
def register_student_for_exam(
    exam_id: int,
    request: Request,
    response: Response,
    student: dict = Depends(require_student),
    db: Session = Depends(get_db),
):
    require_content_same_origin(request)
    exam = db.get(models.Exam, exam_id)
    if exam is None or exam.status == "draft":
        raise HTTPException(404, "آزمون پیدا نشد.")
    if exam.track != "olympiad" or exam.field != student["field"]:
        raise HTTPException(403, "این آزمون برای رشته المپیاد حساب تو نیست.")
    if exam.status not in {"published", "upcoming"}:
        raise HTTPException(409, "مهلت ثبت‌نام این آزمون فعال نیست.")

    registration = (
        db.query(models.ExamRegistration)
        .filter_by(exam_id=exam.id, student_auth_id=student["id"])
        .first()
    )
    now = datetime.now(timezone.utc)
    if registration is None:
        registration = models.ExamRegistration(
            exam_id=exam.id,
            student_auth_id=student["id"],
            status="registered",
            registered_at=now,
        )
        db.add(registration)
    elif registration.status == "registered":
        response.status_code = 200
        return {
            "id": registration.id,
            "exam_id": exam.id,
            "status": registration.status,
            "registered_at": registration.registered_at,
        }
    else:
        registration.status = "registered"
        registration.registered_at = now
        registration.cancelled_at = None
        registration.updated_at = now

    try:
        db.commit()
        db.refresh(registration)
    except IntegrityError as exc:
        db.rollback()
        existing = (
            db.query(models.ExamRegistration)
            .filter_by(exam_id=exam.id, student_auth_id=student["id"], status="registered")
            .first()
        )
        if existing is not None:
            response.status_code = 200
            registration = existing
        else:
            raise HTTPException(503, "ثبت‌نام در آزمون انجام نشد.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(503, "ثبت‌نام در آزمون انجام نشد.") from exc
    return {
        "id": registration.id,
        "exam_id": exam.id,
        "status": registration.status,
        "registered_at": registration.registered_at,
    }


@app.delete("/student/exams/{exam_id}/register")
def cancel_student_exam_registration(
    exam_id: int,
    request: Request,
    student: dict = Depends(require_student),
    db: Session = Depends(get_db),
):
    require_content_same_origin(request)
    registration = (
        db.query(models.ExamRegistration)
        .filter_by(exam_id=exam_id, student_auth_id=student["id"], status="registered")
        .first()
    )
    if registration is None:
        raise HTTPException(404, "ثبت‌نام فعالی برای این آزمون پیدا نشد.")
    now = datetime.now(timezone.utc)
    registration.status = "cancelled"
    registration.cancelled_at = now
    registration.updated_at = now
    db.commit()
    return {"exam_id": exam_id, "status": "cancelled"}


@app.get("/admin/exam-registrations")
def admin_exam_registrations(
    exam_id: int | None = None,
    registration_status: str | None = Query(default=None, alias="status", pattern="^(registered|cancelled)$"),
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    query = db.query(models.ExamRegistration, models.Exam).join(
        models.Exam, models.ExamRegistration.exam_id == models.Exam.id
    )
    if exam_id is not None:
        query = query.filter(models.ExamRegistration.exam_id == exam_id)
    if registration_status:
        query = query.filter(models.ExamRegistration.status == registration_status)
    rows = query.order_by(models.ExamRegistration.registered_at.desc()).limit(500).all()
    return {
        "items": [
            {
                "id": registration.id,
                "exam_id": exam.id,
                "exam_title": exam.title,
                "field": exam.field,
                "student_auth_id": registration.student_auth_id,
                "status": registration.status,
                "registered_at": registration.registered_at,
                "cancelled_at": registration.cancelled_at,
            }
            for registration, exam in rows
        ],
        "total": len(rows),
    }


class ExamQuestionInput(BaseModel):
    position: int = Field(default=1, ge=1, le=500)
    question_type: Literal["single_choice", "written"]
    prompt: str = Field(min_length=5, max_length=6000)
    options: list[str] | None = Field(default=None, min_length=2, max_length=8)
    correct_answer: str | None = Field(default=None, max_length=1000)
    points: int = Field(default=1, ge=1, le=100)

    @field_validator("prompt")
    @classmethod
    def clean_prompt(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 5:
            raise ValueError("متن سؤال کوتاه است.")
        return value

    @field_validator("options")
    @classmethod
    def clean_options(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        cleaned = [item.strip() for item in value]
        if any(not item for item in cleaned) or len(set(cleaned)) != len(cleaned):
            raise ValueError("گزینه‌های سؤال باید غیرخالی و یکتا باشند.")
        return cleaned

    @field_validator("correct_answer")
    @classmethod
    def clean_correct_answer(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None

    @field_validator("question_type")
    @classmethod
    def valid_question_type(cls, value: str) -> str:
        if value not in {"single_choice", "written"}:
            raise ValueError("نوع سؤال معتبر نیست.")
        return value

    @model_validator(mode="after")
    def validate_question_rules(self):
        if self.question_type == "single_choice":
            if not self.options or len(self.options) < 2:
                raise ValueError("سؤال چهارگزینه‌ای باید حداقل دو گزینه داشته باشد.")
            if not self.correct_answer or self.correct_answer not in self.options:
                raise ValueError("پاسخ صحیح باید یکی از گزینه‌ها باشد.")
        elif self.options is not None or self.correct_answer is not None:
            raise ValueError("سؤال تشریحی نباید گزینه یا پاسخ صحیح خودکار داشته باشد.")
        return self


class ExamAnswerInput(BaseModel):
    question_id: int = Field(ge=1)
    answer_text: str = Field(default="", max_length=12000)


class ExamAnswersSave(BaseModel):
    answers: list[ExamAnswerInput] = Field(max_length=100)


class ExamAnswerGradeInput(BaseModel):
    earned_points: int = Field(ge=0, le=100)
    grader_note: str | None = Field(default=None, max_length=2000)


class ExamResultsPublicationInput(BaseModel):
    results_published: bool


def _parse_exam_start(exam) -> datetime:
    raw = (exam.starts_at or "").strip()
    if not raw:
        raise HTTPException(409, "زمان شروع این آزمون هنوز مشخص نشده است.")
    try:
        value = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError as exc:
        raise HTTPException(409, "زمان شروع آزمون معتبر نیست.") from exc
    if value.tzinfo is None or value.utcoffset() is None:
        raise HTTPException(409, "زمان شروع آزمون باید منطقه زمانی داشته باشد.")
    return value


def _public_question(question, answer=None):
    item = {
        "id": question.id,
        "position": question.position,
        "question_type": question.question_type,
        "prompt": question.prompt,
        "options": question.options,
        "points": question.points,
    }
    if answer is not None:
        item["answer_text"] = answer.answer_text
    return item


def _serialize_attempt(attempt, exam):
    return {
        "id": attempt.id,
        "exam_id": attempt.exam_id,
        "status": attempt.status,
        "started_at": attempt.started_at,
        "deadline_at": attempt.deadline_at,
        "submitted_at": attempt.submitted_at,
        "max_score": attempt.max_score,
        "earned_score": attempt.earned_score if exam.results_published and attempt.status == "graded" else None,
        "results_published": bool(exam.results_published and attempt.status == "graded"),
    }


def _finalize_exam_attempt(db: Session, attempt, exam) -> None:
    questions = (
        db.query(models.ExamQuestion)
        .filter_by(exam_id=exam.id)
        .order_by(models.ExamQuestion.position.asc(), models.ExamQuestion.id.asc())
        .all()
    )
    existing = {
        row.question_id: row
        for row in db.query(models.ExamAnswer).filter_by(attempt_id=attempt.id).all()
    }
    for question in questions:
        answer = existing.get(question.id)
        if answer is None:
            answer = models.ExamAnswer(attempt_id=attempt.id, question_id=question.id, answer_text="")
            db.add(answer)
            existing[question.id] = answer
        if question.question_type == "single_choice":
            answer.is_correct = answer.answer_text == question.correct_answer
            answer.earned_points = question.points if answer.is_correct else 0
            answer.graded_at = datetime.now(timezone.utc)
        elif not answer.answer_text.strip():
            answer.earned_points = 0
            answer.graded_at = datetime.now(timezone.utc)
    attempt.max_score = sum(question.points for question in questions)
    answer_rows = list(existing.values())
    attempt.earned_score = sum(row.earned_points or 0 for row in answer_rows if row.earned_points is not None)
    pending_written = any(
        question.question_type == "written"
        and existing[question.id].answer_text.strip()
        and existing[question.id].earned_points is None
        for question in questions
    )
    attempt.status = "submitted" if pending_written else "graded"
    attempt.submitted_at = datetime.now(timezone.utc)
    attempt.graded_at = None if pending_written else attempt.submitted_at
    attempt.updated_at = datetime.now(timezone.utc)


@app.get("/admin/exams/{exam_id}/questions")
def admin_exam_questions(
    exam_id: int,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    if db.get(models.Exam, exam_id) is None:
        raise HTTPException(404, "آزمون پیدا نشد.")
    rows = db.query(models.ExamQuestion).filter_by(exam_id=exam_id).order_by(
        models.ExamQuestion.position.asc(), models.ExamQuestion.id.asc()
    ).all()
    return {"items": [
        {
            **_public_question(row),
            "correct_answer": row.correct_answer,
        }
        for row in rows
    ], "total": len(rows)}


@app.post("/admin/exams/{exam_id}/questions", status_code=201)
def create_exam_question(
    exam_id: int,
    payload: ExamQuestionInput,
    request: Request,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    require_content_same_origin(request)
    exam = db.get(models.Exam, exam_id)
    if exam is None:
        raise HTTPException(404, "آزمون پیدا نشد.")
    if db.query(models.ExamAttempt).filter_by(exam_id=exam_id).first():
        raise HTTPException(409, "پس از شروع اولین تلاش، ساختار سؤال‌های آزمون قابل تغییر نیست.")
    row = models.ExamQuestion(exam_id=exam_id, **payload.model_dump())
    db.add(row)
    try:
        db.commit()
        db.refresh(row)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "شماره ترتیب این سؤال قبلاً استفاده شده است.") from exc
    return {**_public_question(row), "correct_answer": row.correct_answer}


@app.put("/admin/exams/{exam_id}/questions/{question_id}")
def update_exam_question(
    exam_id: int,
    question_id: int,
    payload: ExamQuestionInput,
    request: Request,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    require_content_same_origin(request)
    if db.query(models.ExamAttempt).filter_by(exam_id=exam_id).first():
        raise HTTPException(409, "پس از شروع اولین تلاش، ساختار سؤال‌های آزمون قابل تغییر نیست.")
    row = db.query(models.ExamQuestion).filter_by(id=question_id, exam_id=exam_id).first()
    if row is None:
        raise HTTPException(404, "سؤال پیدا نشد.")
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    try:
        db.commit()
        db.refresh(row)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "شماره ترتیب این سؤال قبلاً استفاده شده است.") from exc
    return {**_public_question(row), "correct_answer": row.correct_answer}


@app.delete("/admin/exams/{exam_id}/questions/{question_id}")
def delete_exam_question(
    exam_id: int,
    question_id: int,
    request: Request,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    require_content_same_origin(request)
    if db.query(models.ExamAttempt).filter_by(exam_id=exam_id).first():
        raise HTTPException(409, "پس از شروع اولین تلاش، سؤال‌های آزمون قابل حذف نیستند.")
    row = db.query(models.ExamQuestion).filter_by(id=question_id, exam_id=exam_id).first()
    if row is None:
        raise HTTPException(404, "سؤال پیدا نشد.")
    db.delete(row)
    db.commit()
    return {"deleted": True}


@app.get("/student/exams/{exam_id}/attempt")
def get_student_exam_attempt(
    exam_id: int,
    student: dict = Depends(require_student),
    db: Session = Depends(get_db),
):
    exam = db.get(models.Exam, exam_id)
    if exam is None or exam.status == "draft":
        raise HTTPException(404, "آزمون پیدا نشد.")
    if exam.track != "olympiad" or exam.field != student["field"]:
        raise HTTPException(403, "این آزمون برای رشته حساب تو نیست.")
    registration = db.query(models.ExamRegistration).filter_by(
        exam_id=exam_id, student_auth_id=student["id"], status="registered"
    ).first()
    if registration is None:
        raise HTTPException(403, "برای شرکت در آزمون ابتدا باید ثبت‌نام کنی.")
    attempt = db.query(models.ExamAttempt).filter_by(
        exam_id=exam_id, student_auth_id=student["id"]
    ).first()
    if attempt is None:
        raise HTTPException(404, "هنوز تلاش آزمون شروع نشده است.")
    deadline = attempt.deadline_at
    if deadline.tzinfo is None:
        deadline = deadline.replace(tzinfo=timezone.utc)
    if attempt.status == "in_progress" and datetime.now(timezone.utc) >= deadline:
        _finalize_exam_attempt(db, attempt, exam)
        db.commit()
        db.refresh(attempt)
    questions = db.query(models.ExamQuestion).filter_by(exam_id=exam_id).order_by(
        models.ExamQuestion.position.asc(), models.ExamQuestion.id.asc()
    ).all()
    answers = {
        row.question_id: row
        for row in db.query(models.ExamAnswer).filter_by(attempt_id=attempt.id).all()
    }
    return {
        **_serialize_attempt(attempt, exam),
        "exam_title": exam.title,
        "questions": [_public_question(question, answers.get(question.id)) for question in questions],
    }


@app.post("/student/exams/{exam_id}/attempt/start", status_code=201)
def start_student_exam_attempt(
    exam_id: int,
    request: Request,
    response: Response,
    student: dict = Depends(require_student),
    db: Session = Depends(get_db),
):
    require_content_same_origin(request)
    exam = db.get(models.Exam, exam_id)
    if exam is None or exam.status == "draft":
        raise HTTPException(404, "آزمون پیدا نشد.")
    if exam.track != "olympiad" or exam.field != student["field"]:
        raise HTTPException(403, "این آزمون برای رشته حساب تو نیست.")
    registration = db.query(models.ExamRegistration).filter_by(
        exam_id=exam_id, student_auth_id=student["id"], status="registered"
    ).first()
    if registration is None:
        raise HTTPException(403, "برای شروع آزمون ابتدا باید ثبت‌نام کنی.")
    if exam.status not in {"published", "upcoming"} or exam.duration_minutes < 1:
        raise HTTPException(409, "این آزمون در حال حاضر قابل شروع نیست.")
    questions = db.query(models.ExamQuestion).filter_by(exam_id=exam_id).all()
    if not questions:
        raise HTTPException(409, "هنوز سؤالی برای این آزمون ثبت نشده است.")
    now = datetime.now(timezone.utc)
    starts_at = _parse_exam_start(exam)
    if now < starts_at:
        raise HTTPException(409, "زمان شروع آزمون هنوز نرسیده است.")
    if now > starts_at + timedelta(minutes=30):
        raise HTTPException(409, "مهلت شروع آزمون به پایان رسیده است.")

    existing = db.query(models.ExamAttempt).filter_by(
        exam_id=exam_id, student_auth_id=student["id"]
    ).first()
    if existing is not None:
        existing_deadline = existing.deadline_at
        if existing_deadline.tzinfo is None:
            existing_deadline = existing_deadline.replace(tzinfo=timezone.utc)
        if existing.status == "in_progress" and now < existing_deadline:
            response.status_code = 200
            return _serialize_attempt(existing, exam)
        if existing.status == "in_progress":
            _finalize_exam_attempt(db, existing, exam)
            db.commit()
            db.refresh(existing)
            raise HTTPException(409, "مهلت این تلاش به پایان رسیده است؛ امکان شروع دوباره وجود ندارد.")
        raise HTTPException(409, "برای این آزمون قبلاً تلاش ثبت شده است و امکان شروع مجدد وجود ندارد.")

    attempt = models.ExamAttempt(
        exam_id=exam_id,
        registration_id=registration.id,
        student_auth_id=student["id"],
        status="in_progress",
        started_at=now,
        deadline_at=now + timedelta(minutes=exam.duration_minutes),
        max_score=sum(question.points for question in questions),
        earned_score=0,
    )
    db.add(attempt)
    try:
        db.commit()
        db.refresh(attempt)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "تلاش آزمون قبلاً شروع شده است.") from exc
    return _serialize_attempt(attempt, exam)


@app.put("/student/exams/{exam_id}/attempt/answers")
def save_student_exam_answers(
    exam_id: int,
    payload: ExamAnswersSave,
    request: Request,
    student: dict = Depends(require_student),
    db: Session = Depends(get_db),
):
    require_content_same_origin(request)
    exam = db.get(models.Exam, exam_id)
    if exam is None:
        raise HTTPException(404, "آزمون پیدا نشد.")
    attempt = db.query(models.ExamAttempt).filter_by(
        exam_id=exam_id, student_auth_id=student["id"]
    ).first()
    if attempt is None:
        raise HTTPException(404, "تلاش آزمون پیدا نشد.")
    now = datetime.now(timezone.utc)
    deadline = attempt.deadline_at
    if deadline.tzinfo is None:
        deadline = deadline.replace(tzinfo=timezone.utc)
    if attempt.status != "in_progress" or now >= deadline:
        if attempt.status == "in_progress":
            _finalize_exam_attempt(db, attempt, exam)
            db.commit()
        raise HTTPException(409, "مهلت پاسخ‌گویی به آزمون پایان یافته است.")
    question_ids = {row.id for row in db.query(models.ExamQuestion).filter_by(exam_id=exam_id).all()}
    if any(item.question_id not in question_ids for item in payload.answers):
        raise HTTPException(422, "یکی از سؤال‌ها متعلق به این آزمون نیست.")
    if len({item.question_id for item in payload.answers}) != len(payload.answers):
        raise HTTPException(422, "یک سؤال بیش از یک بار در فهرست پاسخ‌ها آمده است.")
    rows = {
        row.question_id: row
        for row in db.query(models.ExamAnswer).filter_by(attempt_id=attempt.id).all()
    }
    for item in payload.answers:
        row = rows.get(item.question_id)
        if row is None:
            row = models.ExamAnswer(
                attempt_id=attempt.id,
                question_id=item.question_id,
                answer_text=item.answer_text.strip(),
            )
            db.add(row)
        else:
            row.answer_text = item.answer_text.strip()
            row.updated_at = now
    db.commit()
    return {"saved": len(payload.answers), "saved_at": now}


@app.post("/student/exams/{exam_id}/attempt/submit")
def submit_student_exam_attempt(
    exam_id: int,
    request: Request,
    student: dict = Depends(require_student),
    db: Session = Depends(get_db),
):
    require_content_same_origin(request)
    exam = db.get(models.Exam, exam_id)
    if exam is None:
        raise HTTPException(404, "آزمون پیدا نشد.")
    attempt = db.query(models.ExamAttempt).filter_by(
        exam_id=exam_id, student_auth_id=student["id"]
    ).first()
    if attempt is None:
        raise HTTPException(404, "تلاش آزمون پیدا نشد.")
    if attempt.status != "in_progress":
        raise HTTPException(409, "این آزمون قبلاً تحویل داده شده است.")
    _finalize_exam_attempt(db, attempt, exam)
    db.commit()
    db.refresh(attempt)
    return {
        "status": attempt.status,
        "submitted_at": attempt.submitted_at,
        "results_published": exam.results_published,
    }


@app.get("/student/exams/{exam_id}/result")
def student_exam_result(
    exam_id: int,
    student: dict = Depends(require_student),
    db: Session = Depends(get_db),
):
    exam = db.get(models.Exam, exam_id)
    if exam is None or exam.status == "draft":
        raise HTTPException(404, "آزمون پیدا نشد.")
    attempt = db.query(models.ExamAttempt).filter_by(
        exam_id=exam_id, student_auth_id=student["id"]
    ).first()
    if attempt is None or attempt.status == "in_progress":
        raise HTTPException(409, "هنوز کارنامه‌ای برای این آزمون وجود ندارد.")
    if not exam.results_published or attempt.status != "graded":
        raise HTTPException(409, "کارنامه این آزمون هنوز منتشر نشده است.")
    rows = (
        db.query(models.ExamAnswer, models.ExamQuestion)
        .join(models.ExamQuestion, models.ExamAnswer.question_id == models.ExamQuestion.id)
        .filter(models.ExamAnswer.attempt_id == attempt.id)
        .order_by(models.ExamQuestion.position.asc())
        .all()
    )
    return {
        "exam_id": exam.id,
        "exam_title": exam.title,
        "attempt_id": attempt.id,
        "submitted_at": attempt.submitted_at,
        "earned_score": attempt.earned_score,
        "max_score": attempt.max_score,
        "percentage": round((attempt.earned_score / attempt.max_score) * 100, 2) if attempt.max_score else 0,
        "answers": [
            {
                "question_id": question.id,
                "position": question.position,
                "prompt": question.prompt,
                "answer_text": answer.answer_text,
                "is_correct": answer.is_correct,
                "earned_points": answer.earned_points,
                "max_points": question.points,
                "grader_note": answer.grader_note,
                "correct_answer": question.correct_answer if question.question_type == "single_choice" else None,
            }
            for answer, question in rows
        ],
    }


@app.get("/admin/exams/{exam_id}/attempts")
def admin_exam_attempts(
    exam_id: int,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    exam = db.get(models.Exam, exam_id)
    if exam is None:
        raise HTTPException(404, "آزمون پیدا نشد.")
    attempts = db.query(models.ExamAttempt).filter_by(exam_id=exam_id).order_by(
        models.ExamAttempt.submitted_at.desc(), models.ExamAttempt.id.desc()
    ).all()
    result = []
    for attempt in attempts:
        rows = (
            db.query(models.ExamAnswer, models.ExamQuestion)
            .join(models.ExamQuestion, models.ExamAnswer.question_id == models.ExamQuestion.id)
            .filter(models.ExamAnswer.attempt_id == attempt.id)
            .order_by(models.ExamQuestion.position.asc())
            .all()
        )
        attempt_summary = _serialize_attempt(attempt, exam)
        attempt_summary["earned_score"] = attempt.earned_score
        result.append({
            **attempt_summary,
            "student_auth_id": attempt.student_auth_id,
            "answers": [
                {
                    "id": answer.id,
                    "question_id": question.id,
                    "position": question.position,
                    "question_type": question.question_type,
                    "prompt": question.prompt,
                    "answer_text": answer.answer_text,
                    "earned_points": answer.earned_points,
                    "max_points": question.points,
                    "grader_note": answer.grader_note,
                }
                for answer, question in rows
            ],
        })
    return {"items": result, "total": len(result)}


@app.patch("/admin/exams/{exam_id}/attempts/{attempt_id}/answers/{answer_id}")
def grade_exam_answer(
    exam_id: int,
    attempt_id: int,
    answer_id: int,
    payload: ExamAnswerGradeInput,
    request: Request,
    admin: dict = Depends(require_admin),
    db: Session = Depends(get_db),
):
    require_content_same_origin(request)
    attempt = db.query(models.ExamAttempt).filter_by(id=attempt_id, exam_id=exam_id).first()
    if attempt is None or attempt.status not in {"submitted", "graded"}:
        raise HTTPException(404, "پاسخ تحویل‌شده پیدا نشد.")
    row = (
        db.query(models.ExamAnswer, models.ExamQuestion)
        .join(models.ExamQuestion, models.ExamAnswer.question_id == models.ExamQuestion.id)
        .filter(models.ExamAnswer.id == answer_id, models.ExamAnswer.attempt_id == attempt_id)
        .first()
    )
    if row is None:
        raise HTTPException(404, "پاسخ پیدا نشد.")
    answer, question = row
    if question.question_type != "written":
        raise HTTPException(409, "پاسخ سؤال چهارگزینه‌ای به‌صورت خودکار تصحیح می‌شود.")
    if payload.earned_points > question.points:
        raise HTTPException(422, "نمره واردشده از بارم سؤال بیشتر است.")
    answer.earned_points = payload.earned_points
    answer.grader_note = payload.grader_note.strip() if payload.grader_note else None
    answer.graded_by_admin_id = admin["id"]
    answer.graded_at = datetime.now(timezone.utc)
    db.flush()
    remaining = (
        db.query(models.ExamAnswer)
        .filter_by(attempt_id=attempt_id, earned_points=None)
        .count()
    )
    if remaining == 0:
        attempt.status = "graded"
        attempt.graded_at = datetime.now(timezone.utc)
    attempt.earned_score = sum(
        item.earned_points or 0
        for item in db.query(models.ExamAnswer).filter_by(attempt_id=attempt_id).all()
    )
    attempt.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(attempt)
    return {"answer_id": answer.id, "earned_points": answer.earned_points, "attempt_status": attempt.status}


@app.patch("/admin/exams/{exam_id}/results")
def publish_exam_results(
    exam_id: int,
    payload: ExamResultsPublicationInput,
    request: Request,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    require_content_same_origin(request)
    exam = db.get(models.Exam, exam_id)
    if exam is None:
        raise HTTPException(404, "آزمون پیدا نشد.")
    if payload.results_published:
        pending = db.query(models.ExamAttempt).filter(
            models.ExamAttempt.exam_id == exam_id,
            models.ExamAttempt.status != "graded",
        ).count()
        if pending:
            raise HTTPException(409, "تا زمان تصحیح پاسخ‌های تشریحی، کارنامه قابل انتشار نیست.")
    if exam.results_published != payload.results_published:
        exam.content_updated_at = _next_content_updated_at(exam.content_updated_at)
    exam.results_published = payload.results_published
    exam.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"exam_id": exam.id, "results_published": exam.results_published}


@app.get("/student/calendar")
def student_exam_calendar(
    student: dict = Depends(require_student),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(models.Exam, models.ExamRegistration)
        .join(models.ExamRegistration, models.Exam.id == models.ExamRegistration.exam_id)
        .filter(
            models.ExamRegistration.student_auth_id == student["id"],
            models.ExamRegistration.status == "registered",
            models.Exam.track == "olympiad",
            models.Exam.field == student["field"],
            models.Exam.status.in_(("published", "upcoming")),
            models.Exam.starts_at != "",
        )
        .order_by(models.Exam.starts_at.asc())
        .all()
    )
    items = []
    for exam, _registration in rows:
        try:
            starts_at = _parse_exam_start(exam)
        except HTTPException:
            continue
        items.append({
            "id": "exam-" + str(exam.id),
            "category": "exam",
            "title": exam.title,
            "starts_at": starts_at,
            "duration_minutes": exam.duration_minutes,
            "status": exam.status,
        })
    return {"items": items, "total": len(items)}



# Editorial question bank and rights-managed book/PDF resources.
MAX_PDF_BYTES = 25 * 1024 * 1024


def question_subject_dict(row: models.QuestionSubject, db: Session, *, public: bool = False):
    topics_query = db.query(models.QuestionTopic).filter_by(subject_id=row.id)
    if public:
        topics_query = topics_query.filter_by(status="active")
    topics = topics_query.order_by(
        models.QuestionTopic.parent_topic_id.is_not(None),
        models.QuestionTopic.parent_topic_id,
        models.QuestionTopic.sort_order,
        models.QuestionTopic.title,
        models.QuestionTopic.id,
    ).all()
    if public:
        active_topic_ids = {topic.id for topic in topics}
        topics = [
            topic for topic in topics
            if topic.parent_topic_id is None or topic.parent_topic_id in active_topic_ids
        ]
    return {
        "id": row.id,
        "track": row.track,
        "field": row.field,
        "slug": row.slug,
        "title": row.title,
        "status": row.status,
        "sort_order": row.sort_order,
        "topics": [
            {
                "id": topic.id,
                "subject_id": topic.subject_id,
                "parent_topic_id": topic.parent_topic_id,
                "slug": topic.slug,
                "title": topic.title,
                "status": topic.status,
                "sort_order": topic.sort_order,
            }
            for topic in topics
        ],
    }


def question_subject_dicts(rows: list[models.QuestionSubject], db: Session, *, public: bool = False) -> list[dict]:
    """Serialize subject taxonomy with one topic query instead of one per subject."""
    if not rows:
        return []
    subject_ids = [row.id for row in rows]
    topics_query = db.query(models.QuestionTopic).filter(models.QuestionTopic.subject_id.in_(subject_ids))
    if public:
        topics_query = topics_query.filter(models.QuestionTopic.status == "active")
    topics = topics_query.order_by(
        models.QuestionTopic.parent_topic_id.is_not(None),
        models.QuestionTopic.parent_topic_id,
        models.QuestionTopic.sort_order,
        models.QuestionTopic.title,
        models.QuestionTopic.id,
    ).all()
    topics_by_subject: dict[int, list[models.QuestionTopic]] = {}
    for topic in topics:
        topics_by_subject.setdefault(topic.subject_id, []).append(topic)
    result = []
    for row in rows:
        subject_topics = topics_by_subject.get(row.id, [])
        if public:
            active_topic_ids = {topic.id for topic in subject_topics}
            subject_topics = [
                topic for topic in subject_topics
                if topic.parent_topic_id is None or topic.parent_topic_id in active_topic_ids
            ]
        result.append({
            "id": row.id,
            "track": row.track,
            "field": row.field,
            "slug": row.slug,
            "title": row.title,
            "status": row.status,
            "sort_order": row.sort_order,
            "topics": [
                {
                    "id": topic.id,
                    "subject_id": topic.subject_id,
                    "parent_topic_id": topic.parent_topic_id,
                    "slug": topic.slug,
                    "title": topic.title,
                    "status": topic.status,
                    "sort_order": topic.sort_order,
                }
                for topic in subject_topics
            ],
        })
    return result


def question_taxonomy_payload(db: Session, *, public: bool = False):
    subjects_query = db.query(models.QuestionSubject)
    if public:
        subjects_query = subjects_query.filter_by(status="active")
    subjects = subjects_query.order_by(
        models.QuestionSubject.track,
        models.QuestionSubject.field,
        models.QuestionSubject.sort_order,
        models.QuestionSubject.title,
        models.QuestionSubject.id,
    ).all()
    return {"subjects": question_subject_dicts(subjects, db, public=public)}


def validate_question_taxonomy(
    db: Session,
    track: str,
    field: str,
    subject_id: int | None,
    topic_id: int | None,
    *,
    published: bool = False,
) -> None:
    if topic_id is not None and subject_id is None:
        raise HTTPException(422, "برای انتخاب مبحث باید درس مشخص باشد.")
    subject = db.get(models.QuestionSubject, subject_id) if subject_id is not None else None
    if subject_id is not None:
        if subject is None or subject.track != track or subject.field != field:
            raise HTTPException(422, "درس انتخاب‌شده به این مسیر آموزشی و گروه تعلق ندارد.")
        if published and subject.status != "active":
            raise HTTPException(422, "درس غیرفعال قابل انتشار نیست.")
    topic = db.get(models.QuestionTopic, topic_id) if topic_id is not None else None
    if topic_id is not None:
        if topic is None or topic.subject_id != subject_id:
            raise HTTPException(422, "مبحث انتخاب‌شده متعلق به درس انتخابی نیست.")
        if published and topic.status != "active":
            raise HTTPException(422, "مبحث غیرفعال قابل انتشار نیست.")


def _question_attachment_path(storage_key: str | None) -> Path | None:
    if not storage_key or not re.fullmatch(r"[a-f0-9]{32}[.]pdf", storage_key):
        return None
    return MEDIA_DIR / "questions" / storage_key


def question_dict(
    row: models.SampleQuestion,
    *,
    db: Session | None = None,
    include_focus_terms: bool = False,
    public: bool = False,
    lookups: dict | None = None,
    media_assets: dict | None = None,
):
    keys = (
        "id", "slug", "title", "prompt", "track", "field", "subject_id", "topic_id",
        "topic", "difficulty", "question_type", "options", "image_url", "image_alt",
        "image_caption", "image_width", "image_height", "attachment_name", "attachment_size_bytes",
        "year", "stage", "source_owner", "source_reference", "status",
        "solution_explanation",
    )
    data = {key: getattr(row, key) for key in keys}
    data["attachment_url"] = (
        f"/api/content/questions/{row.slug}/attachment"
        if row.attachment_storage_key else None
    )
    if public and row.solution_status != "published":
        data.pop("solution_explanation", None)
    if not public:
        data.update({
            "permission_status": row.permission_status,
            "permission_note": row.permission_note,
            "solution_status": row.solution_status,
        })
    if db is not None or lookups is not None:
        subject = (lookups or {}).get("subject") if lookups is not None else (db.get(models.QuestionSubject, row.subject_id) if row.subject_id else None)
        topic = (lookups or {}).get("topic") if lookups is not None else (db.get(models.QuestionTopic, row.topic_id) if row.topic_id else None)
        data["subject_title"] = subject.title if subject else None
        data["topic_title"] = topic.title if topic else row.topic or None
        data["parent_topic_title"] = None
        if topic and topic.parent_topic_id:
            parent = (lookups or {}).get("parent_topic") if lookups is not None else db.get(models.QuestionTopic, topic.parent_topic_id)
            data["parent_topic_title"] = parent.title if parent else None
    data.update(seo_metadata_dict(row, include_focus_terms=include_focus_terms))
    if media_assets is not None:
        data["media_assets"] = media_assets
    elif db is not None:
        data["media_assets"] = media_metadata_for_urls(db, [row.image_url, row.og_image_url], owner_type="sample_question", owner_id=str(row.id))
    return data


def public_question_dicts(rows: list[models.SampleQuestion], db: Session) -> list[dict]:
    if not rows:
        return []
    subject_ids = {row.subject_id for row in rows if row.subject_id is not None}
    topic_ids = {row.topic_id for row in rows if row.topic_id is not None}
    subjects = {
        item.id: item for item in db.query(models.QuestionSubject).filter(models.QuestionSubject.id.in_(subject_ids)).all()
    } if subject_ids else {}
    topics = {
        item.id: item for item in db.query(models.QuestionTopic).filter(models.QuestionTopic.id.in_(topic_ids)).all()
    } if topic_ids else {}
    parent_ids = {item.parent_topic_id for item in topics.values() if item.parent_topic_id is not None}
    parents = {
        item.id: item for item in db.query(models.QuestionTopic).filter(models.QuestionTopic.id.in_(parent_ids)).all()
    } if parent_ids else {}
    media_by_owner = media_metadata_for_owners(db, [
        ("sample_question", str(row.id), [row.image_url, row.og_image_url]) for row in rows
    ])
    return [
        question_dict(
            row,
            public=True,
            lookups={
                "subject": subjects.get(row.subject_id),
                "topic": topics.get(row.topic_id),
                "parent_topic": parents.get(topics[row.topic_id].parent_topic_id) if row.topic_id in topics and topics[row.topic_id].parent_topic_id else None,
            },
            media_assets=media_by_owner.get(("sample_question", str(row.id)), {}),
        )
        for row in rows
    ]


def question_set_ids(db: Session, set_id: int) -> list[int]:
    rows = (
        db.query(models.QuestionSetItem)
        .filter_by(question_set_id=set_id)
        .order_by(models.QuestionSetItem.position)
        .all()
    )
    return [row.question_id for row in rows]


def question_set_dict(
    row: models.QuestionSet,
    db: Session,
    *,
    include_focus_terms: bool = False,
    public: bool = False,
    page: int | None = None,
    page_size: int = 20,
    include_questions: bool = False,
):
    data = {
        key: getattr(row, key)
        for key in (
            "id", "slug", "title", "description", "track", "field", "subject_id",
            "topic_id", "topic", "difficulty", "status",
        )
    }
    subject = db.get(models.QuestionSubject, row.subject_id) if row.subject_id else None
    topic = db.get(models.QuestionTopic, row.topic_id) if row.topic_id else None
    data["subject_title"] = subject.title if subject else None
    data["topic_title"] = topic.title if topic else row.topic
    # Public archive cards do not need member IDs. Avoid one membership query
    # per set; the public-set SQL predicate has already checked every member.
    ids = question_set_ids(db, row.id) if (not public or include_questions) else []
    if not public:
        data["question_ids"] = ids
        data["permission_status"] = row.permission_status
        data["permission_note"] = row.permission_note
    elif include_questions:
        query = db.query(models.SampleQuestion).filter(
            models.SampleQuestion.id.in_(ids),
            models.SampleQuestion.status == "published",
            models.SampleQuestion.permission_status == "approved",
        ) if ids else db.query(models.SampleQuestion).filter(models.SampleQuestion.id == -1)
        total = query.count()
        selected_ids = ids if page is None else ids[(page - 1) * page_size:page * page_size]
        public_rows = query.filter(models.SampleQuestion.id.in_(selected_ids)).all() if selected_ids else []
        by_id = {question.id: question for question in public_rows}
        serialized = {
            item["id"]: item for item in public_question_dicts(
                [by_id[question_id] for question_id in selected_ids if question_id in by_id], db
            )
        }
        data["questions"] = [serialized[question_id] for question_id in selected_ids if question_id in serialized]
        if page is not None:
            data["pagination"] = {
                "page": page,
                "page_size": page_size,
                "total": total,
                "pages": (total + page_size - 1) // page_size,
            }
    data.update(seo_metadata_dict(row, include_focus_terms=include_focus_terms))
    return data


def public_question_set_summary_dicts(rows: list[models.QuestionSet], db: Session) -> list[dict]:
    if not rows:
        return []
    subject_ids = {row.subject_id for row in rows if row.subject_id is not None}
    topic_ids = {row.topic_id for row in rows if row.topic_id is not None}
    subjects = {
        item.id: item for item in db.query(models.QuestionSubject).filter(models.QuestionSubject.id.in_(subject_ids)).all()
    } if subject_ids else {}
    topics = {
        item.id: item for item in db.query(models.QuestionTopic).filter(models.QuestionTopic.id.in_(topic_ids)).all()
    } if topic_ids else {}
    result = []
    for row in rows:
        data = {
            key: getattr(row, key)
            for key in (
                "id", "slug", "title", "description", "track", "field", "subject_id",
                "topic_id", "topic", "difficulty", "status",
            )
        }
        subject = subjects.get(row.subject_id)
        topic = topics.get(row.topic_id)
        data["subject_title"] = subject.title if subject else None
        data["topic_title"] = topic.title if topic else row.topic
        data.update(seo_metadata_dict(row))
        result.append(data)
    return result


def resource_dict(
    row: models.LearningResource,
    *,
    include_focus_terms: bool = False,
    public: bool = False,
    db: Session | None = None,
    preloaded: dict | None = None,
):
    keys = (
        "id", "slug", "title", "description", "track", "field", "topic", "category_id", "resource_kind",
        "year", "stage", "exam_organization", "translator", "edition", "page_count",
        "level", "audience", "round", "access_level", "source_reference", "source_owner", "license_name",
        "cover_image_url", "cover_image_alt", "resource_type", "author", "publisher",
        "publication_year", "isbn", "language", "status",
    )
    data = {key: getattr(row, key) for key in keys}
    if preloaded is not None:
        category_ids = preloaded.get("category_ids", [])
        topic_rows = preloaded.get("topic_rows", [])
        data["category_ids"] = category_ids or ([row.category_id] if row.category_id else [])
        data["topic_ids"] = [item.id for item in topic_rows]
        data["topics"] = [{"id": item.id, "slug": item.slug, "title": item.title} for item in topic_rows]
    elif db is not None:
        category_ids = [item.category_id for item in db.query(models.LearningResourceCategory).filter_by(resource_id=row.id).order_by(models.LearningResourceCategory.category_id).all()]
        topic_rows = db.query(models.ResourceTopic).join(
            models.LearningResourceTopic, models.LearningResourceTopic.topic_id == models.ResourceTopic.id
        ).filter(models.LearningResourceTopic.resource_id == row.id).order_by(models.ResourceTopic.sort_order, models.ResourceTopic.title).all()
        data["category_ids"] = category_ids or ([row.category_id] if row.category_id else [])
        data["topic_ids"] = [item.id for item in topic_rows]
        data["topics"] = [{"id": item.id, "slug": item.slug, "title": item.title} for item in topic_rows]
    else:
        data["category_ids"] = [row.category_id] if row.category_id else []
        data["topic_ids"] = []
        data["topics"] = []
    if not public:
        data.update({
            "publication_permission_status": row.publication_permission_status,
            "permission_reference": row.permission_reference,
            "permission_note": row.permission_note,
            "pdf_attached": bool(row.pdf_storage_key),
        })
    elif row.resource_type == "pdf" and row.pdf_storage_key:
        data["download_url"] = f"/api/content/resources/{row.slug}/download"
    data.update(seo_metadata_dict(row, include_focus_terms=include_focus_terms))
    if preloaded is not None:
        data["media_assets"] = preloaded.get("media_assets", {})
    elif db is not None:
        data["media_assets"] = media_metadata_for_urls(db, [row.cover_image_url, row.og_image_url], owner_type="learning_resource", owner_id=str(row.id))
    return data


def public_resource_dicts(rows: list[models.LearningResource], db: Session) -> list[dict]:
    if not rows:
        return []
    resource_ids = [row.id for row in rows]
    category_links = db.query(models.LearningResourceCategory).filter(
        models.LearningResourceCategory.resource_id.in_(resource_ids)
    ).order_by(models.LearningResourceCategory.resource_id, models.LearningResourceCategory.category_id).all()
    category_ids_by_resource: dict[int, list[int]] = {}
    for link in category_links:
        category_ids_by_resource.setdefault(link.resource_id, []).append(link.category_id)
    topics_by_resource: dict[int, list[models.ResourceTopic]] = {}
    # Select the owner key together with each topic so grouping remains linear.
    topic_pairs = db.query(
        models.LearningResourceTopic.resource_id,
        models.ResourceTopic,
    ).join(
        models.ResourceTopic,
        models.ResourceTopic.id == models.LearningResourceTopic.topic_id,
    ).filter(
        models.LearningResourceTopic.resource_id.in_(resource_ids)
    ).order_by(
        models.LearningResourceTopic.resource_id,
        models.ResourceTopic.sort_order,
        models.ResourceTopic.title,
    ).all()
    for resource_id, topic in topic_pairs:
        topics_by_resource.setdefault(resource_id, []).append(topic)
    media_by_owner = media_metadata_for_owners(db, [
        ("learning_resource", str(row.id), [row.cover_image_url, row.og_image_url]) for row in rows
    ])
    return [
        resource_dict(
            row,
            public=True,
            preloaded={
                "category_ids": category_ids_by_resource.get(row.id, []),
                "topic_rows": topics_by_resource.get(row.id, []),
                "media_assets": media_by_owner.get(("learning_resource", str(row.id)), {}),
            },
        )
        for row in rows
    ]


def resource_attachment_dict(row: models.ResourceAttachment, *, public: bool = False, track: str | None = None, field: str | None = None, slug: str | None = None):
    data = {
        "id": row.id,
        "display_title": row.display_title,
        "description": row.description,
        "attachment_kind": row.attachment_kind,
        "media_type": row.media_type,
        "size_bytes": row.size_bytes,
        "sort_order": row.sort_order,
        "pdf_title": row.pdf_title,
        "pdf_author": row.pdf_author,
        "pdf_subject": row.pdf_subject,
        "pdf_keywords": row.pdf_keywords or [],
        "pdf_language": row.pdf_language,
    }
    if public:
        data["download_url"] = f"/resources/{track}/{field}/items/{slug}/attachments/{row.id}/download"
    else:
        data.update({
            "resource_id": row.resource_id,
            "original_filename": row.original_filename,
            "status": row.status,
            "publication_permission_status": row.publication_permission_status,
            "permission_reference": row.permission_reference,
            "permission_note": row.permission_note,
        })
    return data


def require_published_questions(db: Session, ids: list[int]) -> list[models.SampleQuestion]:
    if not ids:
        return []
    found = db.query(models.SampleQuestion).filter(models.SampleQuestion.id.in_(ids)).all()
    if len(found) != len(ids):
        raise HTTPException(422, "یکی از سؤال‌های انتخاب‌شده وجود ندارد.")
    return found


def public_question_query(db: Session):
    active_subject_ids = db.query(models.QuestionSubject.id).filter_by(status="active")
    root_topic_ids = db.query(models.QuestionTopic.id).filter_by(status="active", parent_topic_id=None)
    active_topic_ids = db.query(models.QuestionTopic.id).filter(
        models.QuestionTopic.status == "active",
        or_(models.QuestionTopic.parent_topic_id.is_(None), models.QuestionTopic.parent_topic_id.in_(root_topic_ids)),
    )
    return db.query(models.SampleQuestion).filter(
        models.SampleQuestion.status == "published",
        models.SampleQuestion.permission_status == "approved",
        or_(models.SampleQuestion.subject_id.is_(None), models.SampleQuestion.subject_id.in_(active_subject_ids)),
        or_(models.SampleQuestion.topic_id.is_(None), models.SampleQuestion.topic_id.in_(active_topic_ids)),
    )


@app.get("/question-taxonomy")
def public_question_taxonomy(db: Session = Depends(get_db)):
    return question_taxonomy_payload(db, public=True)


@app.get("/admin/question-taxonomy")
def admin_question_taxonomy(db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    return question_taxonomy_payload(db, public=False)


def _validate_topic_parent(db: Session, subject_id: int, parent_topic_id: int | None, current_id: int | None = None):
    if parent_topic_id is None:
        return
    parent = db.get(models.QuestionTopic, parent_topic_id)
    if parent is None or parent.subject_id != subject_id or parent.id == current_id:
        raise HTTPException(422, "مبحث والد معتبر نیست یا به درس دیگری تعلق دارد.")
    if parent.status != "active":
        raise HTTPException(422, "مبحث والد غیرفعال است و نمی‌تواند زیربخش فعال داشته باشد.")
    if parent.parent_topic_id is not None:
        raise HTTPException(422, "زیربخش فقط می‌تواند یک سطح زیر مبحث اصلی قرار بگیرد.")
    cursor = parent
    visited: set[int] = set()
    while cursor is not None:
        if cursor.id in visited or cursor.id == current_id:
            raise HTTPException(422, "ایجاد چرخه در سلسله‌مراتب مباحث مجاز نیست.")
        visited.add(cursor.id)
        cursor = db.get(models.QuestionTopic, cursor.parent_topic_id) if cursor.parent_topic_id else None


@app.post("/admin/question-subjects", status_code=201)
def create_question_subject(payload: QuestionSubjectInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    _assert_unique_taxonomy_title(
        db, models.QuestionSubject, payload.title,
        {"track": payload.track, "field": payload.field},
        message="در این گروه آموزشی درسی با همین عنوان نرمال‌شده وجود دارد.",
    )
    row = models.QuestionSubject(**payload.model_dump())
    db.add(row)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "این درس برای گروه آموزشی انتخاب‌شده قبلاً ثبت شده است.") from exc
    db.refresh(row)
    return question_subject_dict(row, db)


@app.put("/admin/question-subjects/{subject_id}")
def update_question_subject(subject_id: int, payload: QuestionSubjectInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.QuestionSubject, subject_id)
    if row is None:
        raise HTTPException(404, "درس پیدا نشد.")
    _assert_unique_taxonomy_title(
        db, models.QuestionSubject, payload.title,
        {"track": payload.track, "field": payload.field},
        current_id=subject_id,
        message="در این گروه آموزشی درسی با همین عنوان نرمال‌شده وجود دارد.",
    )
    if (row.track, row.field) != (payload.track, payload.field) and (
        db.query(models.SampleQuestion).filter_by(subject_id=subject_id).first()
        or db.query(models.QuestionSet).filter_by(subject_id=subject_id).first()
    ):
        raise HTTPException(409, "مسیر آموزشی یک درس دارای سؤال یا مجموعه قابل تغییر نیست.")
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "تعارض در شناسه یا درس ثبت‌شده رخ داد.") from exc
    db.refresh(row)
    return question_subject_dict(row, db)


@app.delete("/admin/question-subjects/{subject_id}")
def delete_question_subject(subject_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.QuestionSubject, subject_id)
    if row is None:
        raise HTTPException(404, "درس پیدا نشد.")
    referenced = (
        db.query(models.SampleQuestion).filter_by(subject_id=subject_id).first()
        or db.query(models.QuestionSet).filter_by(subject_id=subject_id).first()
        or db.query(models.QuestionTopic).filter_by(subject_id=subject_id).first()
    )
    if referenced:
        raise HTTPException(409, "درس دارای مبحث، سؤال یا مجموعه است؛ ابتدا آن‌ها را منتقل یا غیرفعال کنید.")
    db.delete(row)
    db.commit()
    return {"deleted": True}


@app.post("/admin/question-topics", status_code=201)
def create_question_topic(payload: QuestionTopicInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    if db.get(models.QuestionSubject, payload.subject_id) is None:
        raise HTTPException(422, "درس انتخاب‌شده وجود ندارد.")
    _validate_topic_parent(db, payload.subject_id, payload.parent_topic_id)
    _assert_unique_taxonomy_title(
        db, models.QuestionTopic, payload.title,
        {"subject_id": payload.subject_id, "parent_topic_id": payload.parent_topic_id},
        message="در این شاخه از درس، مبحثی با همین عنوان نرمال‌شده وجود دارد.",
    )
    row = models.QuestionTopic(**payload.model_dump())
    db.add(row)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "این مبحث در درس انتخاب‌شده قبلاً ثبت شده است.") from exc
    db.refresh(row)
    return {
        "id": row.id, "subject_id": row.subject_id, "parent_topic_id": row.parent_topic_id,
        "slug": row.slug, "title": row.title, "status": row.status, "sort_order": row.sort_order,
    }


@app.put("/admin/question-topics/{topic_id}")
def update_question_topic(topic_id: int, payload: QuestionTopicInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.QuestionTopic, topic_id)
    if row is None:
        raise HTTPException(404, "مبحث پیدا نشد.")
    if db.get(models.QuestionSubject, payload.subject_id) is None:
        raise HTTPException(422, "درس انتخاب‌شده وجود ندارد.")
    _validate_topic_parent(db, payload.subject_id, payload.parent_topic_id, current_id=topic_id)
    _assert_unique_taxonomy_title(
        db, models.QuestionTopic, payload.title,
        {"subject_id": payload.subject_id, "parent_topic_id": payload.parent_topic_id},
        current_id=topic_id,
        message="در این شاخه از درس، مبحثی با همین عنوان نرمال‌شده وجود دارد.",
    )
    if row.subject_id != payload.subject_id and (
        db.query(models.SampleQuestion).filter_by(topic_id=topic_id).first()
        or db.query(models.QuestionSet).filter_by(topic_id=topic_id).first()
    ):
        raise HTTPException(409, "مبحث دارای سؤال یا مجموعه را نمی‌توان به درس دیگری منتقل کرد.")
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "تعارض در شناسه یا مبحث ثبت‌شده رخ داد.") from exc
    db.refresh(row)
    return {
        "id": row.id, "subject_id": row.subject_id, "parent_topic_id": row.parent_topic_id,
        "slug": row.slug, "title": row.title, "status": row.status, "sort_order": row.sort_order,
    }


@app.delete("/admin/question-topics/{topic_id}")
def delete_question_topic(topic_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.QuestionTopic, topic_id)
    if row is None:
        raise HTTPException(404, "مبحث پیدا نشد.")
    referenced = (
        db.query(models.SampleQuestion).filter_by(topic_id=topic_id).first()
        or db.query(models.QuestionSet).filter_by(topic_id=topic_id).first()
        or db.query(models.QuestionTopic).filter_by(parent_topic_id=topic_id).first()
    )
    if referenced:
        raise HTTPException(409, "مبحث دارای زیربخش، سؤال یا مجموعه است و قابل حذف نیست.")
    db.delete(row)
    db.commit()
    return {"deleted": True}


@app.get("/questions")
def public_questions(
    track: str | None = None,
    field: str | None = None,
    subject_id: int | None = Query(default=None, ge=1),
    topic_id: int | None = Query(default=None, ge=1),
    topic: str | None = Query(default=None, max_length=160),
    difficulty: str | None = None,
    question_type: str | None = None,
    q: str | None = Query(default=None, max_length=120),
    page: int | None = Query(default=None, ge=1, le=10000),
    page_size: int | None = Query(default=None, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = public_question_query(db)
    validate_question_filter_scope(track, field)
    if track is not None:
        query = query.filter_by(track=track)
    if field is not None:
        query = query.filter_by(field=field)
    if subject_id is not None:
        subject = db.get(models.QuestionSubject, subject_id)
        if subject is None or subject.status != "active":
            raise HTTPException(422, "درس انتخاب‌شده در دسترس نیست.")
        if (track and subject.track != track) or (field and subject.field != field):
            raise HTTPException(422, "درس با فیلتر مسیر آموزشی و گروه سازگار نیست.")
        query = query.filter_by(subject_id=subject_id)
    if topic_id is not None:
        selected_topic = db.get(models.QuestionTopic, topic_id)
        if selected_topic is None or selected_topic.status != "active":
            raise HTTPException(422, "مبحث انتخاب‌شده در دسترس نیست.")
        if subject_id is not None and selected_topic.subject_id != subject_id:
            raise HTTPException(422, "مبحث به درس انتخاب‌شده تعلق ندارد.")
        query = query.filter_by(topic_id=topic_id)
    if topic:
        query = query.filter(models.SampleQuestion.topic == normalize_taxonomy_display(topic))
    if difficulty:
        if difficulty not in {"introductory", "intermediate", "advanced"}:
            raise HTTPException(422, "سطح دشواری معتبر نیست.")
        query = query.filter_by(difficulty=difficulty)
    if question_type:
        if question_type not in {"short_answer", "multiple_choice", "calculation", "proof", "other"}:
            raise HTTPException(422, "نوع سؤال معتبر نیست.")
        query = query.filter_by(question_type=question_type)
    query = _apply_public_search(
        query, q, models.SampleQuestion.title, models.SampleQuestion.prompt, models.SampleQuestion.topic,
    )
    ordering = query.order_by(models.SampleQuestion.updated_at.desc(), models.SampleQuestion.id.desc())
    if page is None and page_size is None:
        return public_question_dicts(ordering.limit(20).all(), db)
    current_page = page or 1
    current_size = page_size or 20
    validate_public_pagination(current_page, current_size)
    total = query.count()
    rows = ordering.offset((current_page - 1) * current_size).limit(current_size).all()
    return {
        "items": public_question_dicts(rows, db),
        "total": total,
        "page": current_page,
        "page_size": current_size,
        "pages": (total + current_size - 1) // current_size,
    }

@app.get("/questions/sitemap")
def public_question_sitemap(db: Session = Depends(get_db)):
    query = public_question_query(db)
    total = query.count()
    rows = (
        query.filter(models.SampleQuestion.robots_index.is_(True))
        .with_entities(models.SampleQuestion.slug, models.SampleQuestion.canonical_path,
                       models.SampleQuestion.updated_at, models.SampleQuestion.title,
                       func.length(func.trim(models.SampleQuestion.prompt)).label("has_prompt"))
        .order_by(models.SampleQuestion.updated_at.desc(), models.SampleQuestion.id.desc())
        .all()
    )
    return {
        "total": total,
        "items": [
            {"url": f"/questions/{row.slug}", "last_modified": _article_timestamp(row.updated_at)}
            for row in rows if row.slug != "sitemap" and row.title.strip() and row.has_prompt
            and row.canonical_path in (None, "", f"/questions/{row.slug}")
        ],
    }


@app.get("/questions/{slug}")
def public_question(slug: str, db: Session = Depends(get_db)):
    row = public_question_query(db).filter_by(slug=slug).first()
    if not row:
        raise HTTPException(404, "question not found")
    return question_dict(row, db=db, public=True)


def is_public_question_set(row: models.QuestionSet, db: Session) -> bool:
    ids = question_set_ids(db, row.id)
    if not ids:
        return False
    if row.subject_id is not None:
        subject = db.get(models.QuestionSubject, row.subject_id)
        if subject is None or subject.status != "active":
            return False
    if row.topic_id is not None:
        topic = db.get(models.QuestionTopic, row.topic_id)
        if topic is None or topic.status != "active" or topic.subject_id != row.subject_id:
            return False
    public_count = public_question_query(db).filter(models.SampleQuestion.id.in_(ids)).count()
    return public_count == len(ids)


def public_question_set_query(db: Session):
    """Filter to published sets whose members are all publicly accessible, in SQL."""
    visible_questions = public_question_query(db).with_entities(
        models.SampleQuestion.id.label("question_id")
    ).subquery()
    public_set_ids = (
        db.query(models.QuestionSetItem.question_set_id)
        .outerjoin(visible_questions, visible_questions.c.question_id == models.QuestionSetItem.question_id)
        .group_by(models.QuestionSetItem.question_set_id)
        .having(func.count(models.QuestionSetItem.question_id) > 0)
        .having(func.count(models.QuestionSetItem.question_id) == func.count(visible_questions.c.question_id))
    )
    active_subject = db.query(models.QuestionSubject.id).filter(
        models.QuestionSubject.id == models.QuestionSet.subject_id,
        models.QuestionSubject.status == "active",
    ).exists()
    active_topic = db.query(models.QuestionTopic.id).filter(
        models.QuestionTopic.id == models.QuestionSet.topic_id,
        models.QuestionTopic.status == "active",
        models.QuestionTopic.subject_id == models.QuestionSet.subject_id,
    ).exists()
    return (
        db.query(models.QuestionSet)
        .filter_by(status="published", permission_status="approved")
        .filter(models.QuestionSet.id.in_(public_set_ids))
        .filter(or_(models.QuestionSet.subject_id.is_(None), active_subject))
        .filter(or_(models.QuestionSet.topic_id.is_(None), active_topic))
    )


@app.get("/question-sets/sitemap")
def public_question_sets_sitemap(
    min_questions: int = Query(default=1, ge=1), db: Session = Depends(get_db)
):
    # Match is_public_question_set without running membership queries per set.
    visible = public_question_query(db).with_entities(
        models.SampleQuestion.id, models.SampleQuestion.updated_at,
    ).subquery()
    member = models.QuestionSetItem
    group = models.QuestionSet
    subject = models.QuestionSubject
    topic = models.QuestionTopic
    rows = (
        db.query(group.id, group.slug, group.title, group.robots_index, group.canonical_path, group.updated_at,
                 func.count(member.id).label("size"), func.max(visible.c.updated_at).label("latest"))
        .join(member, member.question_set_id == group.id)
        .outerjoin(visible, visible.c.id == member.question_id)
        .filter(
            group.status == "published", group.permission_status == "approved",
            or_(group.subject_id.is_(None), group.subject_id.in_(db.query(subject.id).filter_by(status="active"))),
            or_(group.topic_id.is_(None), db.query(topic.id).filter(
                topic.id == group.topic_id, topic.status == "active", topic.subject_id == group.subject_id,
            ).exists()),
        )
        .group_by(group.id)
        .having(func.count(member.id) == func.count(visible.c.id))
        .order_by(group.updated_at.desc(), group.id.desc())
    )
    items = []
    total = 0
    for row in rows:
        total += 1
        path = f"/question-sets/{row.slug}"
        if (row.robots_index and row.slug != "sitemap" and row.title.strip() and row.size >= min_questions
                and row.canonical_path in (None, "", path)):
            items.append({"url": path, "last_modified": _article_timestamp(max(row.updated_at, row.latest))})
    return {"total": total, "items": items}


@app.get("/question-sets")
def public_question_sets(
    track: str | None = None,
    field: str | None = None,
    subject_id: int | None = Query(default=None, ge=1),
    topic_id: int | None = Query(default=None, ge=1),
    difficulty: str | None = None,
    q: str | None = Query(default=None, max_length=120),
    page: int | None = Query(default=None, ge=1, le=10000),
    page_size: int | None = Query(default=None, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = public_question_set_query(db)
    validate_question_filter_scope(track, field)
    if track is not None:
        query = query.filter_by(track=track)
    if field is not None:
        query = query.filter_by(field=field)
    if subject_id is not None:
        subject = db.get(models.QuestionSubject, subject_id)
        if subject is None or subject.status != "active":
            raise HTTPException(422, "درس انتخاب‌شده در دسترس نیست.")
        if (track and subject.track != track) or (field and subject.field != field):
            raise HTTPException(422, "درس با فیلتر مسیر آموزشی و گروه سازگار نیست.")
        query = query.filter_by(subject_id=subject_id)
    if topic_id is not None:
        selected_topic = db.get(models.QuestionTopic, topic_id)
        if selected_topic is None or selected_topic.status != "active":
            raise HTTPException(422, "مبحث انتخاب‌شده در دسترس نیست.")
        if subject_id is not None and selected_topic.subject_id != subject_id:
            raise HTTPException(422, "مبحث به درس انتخاب‌شده تعلق ندارد.")
        query = query.filter_by(topic_id=topic_id)
    if difficulty:
        if difficulty not in {"introductory", "intermediate", "advanced"}:
            raise HTTPException(422, "سطح دشواری معتبر نیست.")
        query = query.filter_by(difficulty=difficulty)
    query = _apply_public_search(query, q, models.QuestionSet.title, models.QuestionSet.description, models.QuestionSet.topic)
    ordering = query.order_by(models.QuestionSet.updated_at.desc(), models.QuestionSet.id.desc())
    if page is None and page_size is None:
        return public_question_set_summary_dicts(ordering.limit(20).all(), db)
    current_page = page or 1
    current_size = page_size or 20
    validate_public_pagination(current_page, current_size)
    total = query.count()
    rows = ordering.offset((current_page - 1) * current_size).limit(current_size).all()
    return {
        "items": public_question_set_summary_dicts(rows, db),
        "total": total,
        "page": current_page,
        "page_size": current_size,
        "pages": (total + current_size - 1) // current_size,
    }

@app.get("/question-sets/{slug}")
def public_question_set(
    slug: str,
    page: int | None = Query(default=None, ge=1, le=10000),
    page_size: int | None = Query(default=None, ge=1, le=100),
    db: Session = Depends(get_db),
):
    row = (
        db.query(models.QuestionSet)
        .filter_by(slug=slug, status="published", permission_status="approved")
        .first()
    )
    if not row or not is_public_question_set(row, db):
        raise HTTPException(404, "question set not found")
    if page is None and page_size is None:
        return question_set_dict(row, db, public=True, include_questions=True)
    current_page = page or 1
    current_size = page_size or 20
    validate_public_pagination(current_page, current_size)
    return question_set_dict(
        row, db, public=True, page=current_page, page_size=current_size,
        include_questions=True,
    )


@app.get("/questions/{slug}/attachment")
def download_question_attachment(slug: str, db: Session = Depends(get_db)):
    row = public_question_query(db).filter_by(slug=slug).first()
    if row is None:
        raise HTTPException(404, "question not found")
    path = _question_attachment_path(row.attachment_storage_key)
    if path is None or not path.is_file():
        raise HTTPException(404, "question attachment not found")
    return FileResponse(
        path,
        media_type="application/pdf",
        filename=row.attachment_name or f"{row.slug}.pdf",
        headers={
            "X-Robots-Tag": "noindex, nofollow",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )


@app.get("/admin/questions")
def admin_questions(db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    return [question_dict(row, db=db, include_focus_terms=True) for row in db.query(models.SampleQuestion).order_by(models.SampleQuestion.id.desc()).all()]


@app.post("/admin/questions", status_code=201)
def create_question(payload: SampleQuestionInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    validate_question_taxonomy(
        db, payload.track, payload.field, payload.subject_id, payload.topic_id,
        published=payload.status == "published",
    )
    row = models.SampleQuestion(**payload.model_dump())
    db.add(row)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "این Slug سؤال قبلاً ثبت شده است.") from exc
    db.refresh(row)
    return question_dict(row, db=db, include_focus_terms=True)


@app.put("/admin/questions/{question_id}")
def update_question(question_id: int, payload: SampleQuestionInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.SampleQuestion, question_id)
    if not row:
        raise HTTPException(404, "question not found")
    validate_question_taxonomy(
        db, payload.track, payload.field, payload.subject_id, payload.topic_id,
        published=payload.status == "published",
    )
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "این Slug سؤال قبلاً ثبت شده است.") from exc
    db.refresh(row)
    return question_dict(row, db=db, include_focus_terms=True)


@app.put("/admin/questions/{question_id}/attachment")
async def upload_question_attachment(
    question_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    row = db.get(models.SampleQuestion, question_id)
    if row is None:
        raise HTTPException(404, "question not found")
    if file.content_type != "application/pdf":
        raise HTTPException(415, "فقط فایل PDF برای ضمیمه سؤال پذیرفته می‌شود.")
    original_name = (file.filename or "question-attachment.pdf").replace("\\", "/").rsplit("/", 1)[-1].strip()
    if len(original_name) > 255:
        raise HTTPException(422, "نام فایل ضمیمه نباید بیشتر از ۲۵۵ نویسه باشد.")
    if any(ord(character) < 32 for character in original_name):
        raise HTTPException(422, "نام فایل ضمیمه دارای نویسه غیرمجاز است.")
    if not original_name.lower().endswith(".pdf"):
        raise HTTPException(415, "نام فایل ضمیمه باید پسوند PDF داشته باشد.")
    content = await file.read(MAX_PDF_BYTES + 1)
    if len(content) > MAX_PDF_BYTES:
        raise HTTPException(413, "حجم PDF نباید بیشتر از ۲۵ مگابایت باشد.")
    if not content.startswith(b"%PDF-") or b"%%EOF" not in content[-2048:]:
        raise HTTPException(415, "ساختار فایل PDF معتبر نیست.")
    directory = MEDIA_DIR / "questions"
    directory.mkdir(parents=True, exist_ok=True)
    storage_key = f"{uuid4().hex}.pdf"
    target = directory / storage_key
    target.write_bytes(content)
    old_path = _question_attachment_path(row.attachment_storage_key)
    row.attachment_storage_key = storage_key
    row.attachment_name = original_name[:255]
    row.attachment_size_bytes = len(content)
    try:
        db.commit()
    except Exception:
        db.rollback()
        target.unlink(missing_ok=True)
        raise
    if old_path and old_path != target:
        old_path.unlink(missing_ok=True)
    db.refresh(row)
    return question_dict(row, db=db, include_focus_terms=True)


@app.delete("/admin/questions/{question_id}/attachment")
def delete_question_attachment(
    question_id: int,
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    row = db.get(models.SampleQuestion, question_id)
    if row is None:
        raise HTTPException(404, "question not found")
    old_path = _question_attachment_path(row.attachment_storage_key)
    row.attachment_storage_key = None
    row.attachment_name = None
    row.attachment_size_bytes = None
    db.commit()
    if old_path:
        old_path.unlink(missing_ok=True)
    return {"deleted": True}


@app.delete("/admin/questions/{question_id}")
def delete_question(question_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.SampleQuestion, question_id)
    if not row:
        raise HTTPException(404, "question not found")
    if db.query(models.QuestionSetItem).filter_by(question_id=question_id).first():
        raise HTTPException(409, "ابتدا سؤال را از مجموعه‌های سؤال خارج کنید.")
    attachment_path = _question_attachment_path(row.attachment_storage_key)
    db.delete(row)
    db.commit()
    if attachment_path:
        attachment_path.unlink(missing_ok=True)
    return {"deleted": True}


@app.get("/admin/question-sets")
def admin_question_sets(db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    return [question_set_dict(row, db, include_focus_terms=True) for row in db.query(models.QuestionSet).order_by(models.QuestionSet.id.desc()).all()]


def _save_question_set(row, payload: QuestionSetInput, db: Session):
    validate_question_taxonomy(
        db, payload.track, payload.field, payload.subject_id, payload.topic_id,
        published=payload.status == "published",
    )
    questions = require_published_questions(db, payload.question_ids)
    if payload.status == "published":
        if not questions or any(q.status != "published" or q.permission_status != "approved" for q in questions):
            raise HTTPException(422, "مجموعه منتشرشده باید حداقل یک سؤال منتشرشده با حقوق تأییدشده داشته باشد.")
        if any(q.track != payload.track or q.field != payload.field for q in questions):
            raise HTTPException(422, "مسیر آموزشی سؤال‌های مجموعه باید با خود مجموعه یکسان باشد.")
        if payload.subject_id is not None and any(q.subject_id != payload.subject_id for q in questions):
            raise HTTPException(422, "درس سؤال‌های مجموعه باید با درس خود مجموعه یکسان باشد.")
        if payload.topic_id is not None and any(q.topic_id != payload.topic_id for q in questions):
            raise HTTPException(422, "مبحث سؤال‌های مجموعه باید با مبحث خود مجموعه یکسان باشد.")
        if payload.difficulty is not None and any(q.difficulty != payload.difficulty for q in questions):
            raise HTTPException(422, "سطح سؤال‌های مجموعه باید با سطح خود مجموعه سازگار باشد.")
    values = payload.model_dump(exclude={"question_ids"})
    for key, value in values.items():
        setattr(row, key, value)
    db.flush()
    db.query(models.QuestionSetItem).filter_by(question_set_id=row.id).delete(synchronize_session=False)
    for position, question in enumerate(questions):
        db.add(models.QuestionSetItem(question_set_id=row.id, question_id=question.id, position=position))


@app.post("/admin/question-sets", status_code=201)
def create_question_set(payload: QuestionSetInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = models.QuestionSet()
    db.add(row)
    try:
        _save_question_set(row, payload, db)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "این Slug مجموعه سؤال قبلاً ثبت شده است.") from exc
    db.refresh(row)
    return question_set_dict(row, db, include_focus_terms=True)


@app.put("/admin/question-sets/{set_id}")
def update_question_set(set_id: int, payload: QuestionSetInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.QuestionSet, set_id)
    if not row:
        raise HTTPException(404, "question set not found")
    try:
        _save_question_set(row, payload, db)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "تعارض در شناسه یا ترتیب سؤال‌های مجموعه رخ داد.") from exc
    db.refresh(row)
    return question_set_dict(row, db, include_focus_terms=True)


@app.delete("/admin/question-sets/{set_id}")
def delete_question_set(set_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.QuestionSet, set_id)
    if not row:
        raise HTTPException(404, "question set not found")
    db.query(models.QuestionSetItem).filter_by(question_set_id=set_id).delete(synchronize_session=False)
    db.delete(row)
    db.commit()
    return {"deleted": True}


def _public_resource_query(db: Session):
    return db.query(models.LearningResource).filter_by(status="published", publication_permission_status="approved", access_level="public")


def _resource_sitemap(db: Session, add):
    # Use the same publication gate as the HTML detail and list APIs. Project
    # only discovery fields, never PDF references, permission notes or bodies.
    model = models.LearningResource
    attachment = models.ResourceAttachment
    files = db.query(
        attachment.resource_id, func.max(attachment.updated_at).label("modified"),
    ).filter_by(status="published", publication_permission_status="approved").group_by(attachment.resource_id).subquery()
    rows = _public_resource_query(db).outerjoin(files, files.c.resource_id == model.id).with_entities(
        model.id, model.slug, model.track, model.field, model.category_id, model.resource_kind,
        model.robots_index, model.canonical_path, model.updated_at, model.title, files.c.modified,
        func.length(func.trim(model.description)).label("has_description"), model.author, model.publisher,
        model.isbn, model.edition, model.year, model.stage, model.publication_year, model.topic,
    )
    scopes = {}
    landings = set()
    category_scopes = set()
    for row in rows:
        if row.field not in RESOURCE_FIELDS_BY_TRACK.get(row.track, ()) or not row.title.strip():
            continue
        scope = f"/resources/{row.track}/{row.field}"
        landings.update(("/resources", f"/resources/{row.track}", scope))
        if row.resource_kind == "past_exam":
            landings.add(f"{scope}/past-exams")
        scopes[row.id] = (row.track, row.field)
        if row.category_id:
            category_scopes.add((row.category_id, row.track, row.field))
        # A book or past exam can have real bibliographic details without a synopsis.
        details = (row.author, row.publisher, row.isbn, row.edition, row.stage, row.topic)
        if row.robots_index and (row.has_description or row.year or row.publication_year
                                 or any((value or "").strip() for value in details)):
            modified = max(row.updated_at, row.modified) if row.modified else row.updated_at
            add(resource_item_path(row.track, row.field, row.slug), modified, row.canonical_path)
    for path in landings:
        add(path)

    links = models.LearningResourceCategory
    assignments = _public_resource_query(db).join(links, links.resource_id == model.id).with_entities(
        links.resource_id, links.category_id,
    )
    for resource_id, category_id in assignments:
        if resource_id in scopes:
            category_scopes.add((category_id, *scopes[resource_id]))
    categories = {c.id: c for c in db.query(models.ResourceCategory).filter_by(status="active")}
    for category_id, track, field in category_scopes:
        category = categories.get(category_id)
        if not category or not category.robots_index or not category.description.strip() or not category.title.strip():
            continue
        chain = []
        seen = set()
        current = category
        while current and current.id not in seen:
            if current.track_scope not in (None, track) or current.field_scope not in (None, field):
                break
            chain.append(current.slug)
            seen.add(current.id)
            if current.parent_id is None:
                path = f"/resources/{track}/{field}/categories/" + "/".join(reversed(chain))
                add(path, category.updated_at, category.canonical_path)
                break
            current = categories.get(current.parent_id)


@app.get("/sitemap")
def public_sitemap(response: Response, db: Session = Depends(get_db)):
    """Minimal public paths for Next.js. The frontend owns static routes and the trusted origin."""
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Robots-Tag"] = "noindex, nofollow"
    redirects = {path for (path,) in db.query(models.UrlRedirect.source_path)}
    items = []
    overrides = []

    def add(path, modified=None, canonical=None):
        if path not in redirects and (not canonical or canonical == path) and is_allowed_public_route_path(path):
            items.append({"url": path, "last_modified": _article_timestamp(modified)})

    for page in db.query(models.SitePage).filter_by(status="published"):
        path = page_path_for_slug(page.slug)
        eligible = bool(page.robots_index and page.title.strip() and has_page_content(page.content, page.sections)
                        and (not page.canonical_path or page.canonical_path == path))
        if path.startswith("/pages/"):
            if eligible:
                add(path, page.updated_at)
        else:
            # Even a noindex override must suppress its static fallback.
            overrides.append({"url": path, "indexable": eligible, "last_modified": _article_timestamp(page.updated_at)})

    for model, prefix, condition in (
        (models.Article, "/blog", models.Article.status == "published"),
        (models.Exam, "/exams", models.Exam.status.in_(PUBLIC_EXAM_STATUSES)),
    ):
        query = db.query(model.slug, model.robots_index, model.content_updated_at, model.canonical_path).filter(
            condition, func.length(func.trim(model.title)) > 0,
        )
        if model is models.Article:
            query = query.filter(func.length(func.trim(model.body)) > 0)
        has_content = False
        for row in query:
            has_content = True
            if row.robots_index:
                add(f"{prefix}/{row.slug}", row.content_updated_at, row.canonical_path)
        if has_content:
            add(prefix)
    _resource_sitemap(db, add)
    return {"items": items, "overrides": overrides}


def _category_dict(row, *, include_focus_terms: bool = False):
    data = {
        "id": row.id, "parent_id": row.parent_id, "track_scope": row.track_scope,
        "field_scope": row.field_scope, "slug": row.slug, "title": row.title,
        "description": row.description, "status": row.status, "sort_order": row.sort_order,
    }
    data.update(seo_metadata_dict(row, include_focus_terms=include_focus_terms))
    return data


def _validate_resource_categories(db: Session, category_ids: list[int], track: str, field: str):
    for category_id in category_ids:
        _validate_resource_category(db, category_id, track, field)


def _validate_resource_topics(db: Session, topic_ids: list[int], track: str, field: str):
    for topic_id in topic_ids:
        topic = db.get(models.ResourceTopic, topic_id)
        if topic is None or topic.status != "active":
            raise HTTPException(422, "مبحث منبع معتبر یا فعال نیست.")
        if topic.track_scope and topic.track_scope != track:
            raise HTTPException(422, "مبحث به مسیر آموزشی دیگری تعلق دارد.")
        if topic.field_scope and topic.field_scope != field:
            raise HTTPException(422, "مبحث به گروه/رشته دیگری تعلق دارد.")
        if topic.parent_topic_id:
            parent = db.get(models.ResourceTopic, topic.parent_topic_id)
            if parent is None or parent.status != "active":
                raise HTTPException(422, "مبحث والد فعال نیست.")


def _sync_resource_relations(db: Session, row: models.LearningResource, category_ids: list[int], topic_ids: list[int]):
    db.query(models.LearningResourceCategory).filter_by(resource_id=row.id).delete(synchronize_session=False)
    db.query(models.LearningResourceTopic).filter_by(resource_id=row.id).delete(synchronize_session=False)
    for category_id in dict.fromkeys(category_ids):
        db.add(models.LearningResourceCategory(resource_id=row.id, category_id=category_id))
    for topic_id in dict.fromkeys(topic_ids):
        db.add(models.LearningResourceTopic(resource_id=row.id, topic_id=topic_id))
    row.category_id = category_ids[0] if category_ids else None


def _validate_resource_category(db: Session, category_id: int | None, track: str, field: str):
    if category_id is None:
        return
    category = db.get(models.ResourceCategory, category_id)
    if category is None or category.status != "active":
        raise HTTPException(422, "دسته‌بندی منبع معتبر یا فعال نیست.")
    if category.track_scope and category.track_scope != track:
        raise HTTPException(422, "دسته‌بندی به مسیر آموزشی دیگری تعلق دارد.")
    if category.field_scope and category.field_scope != field:
        raise HTTPException(422, "دسته‌بندی به گروه/رشته دیگری تعلق دارد.")
    if category.parent_id:
        parent = db.get(models.ResourceCategory, category.parent_id)
        if parent is None or parent.status != "active":
            raise HTTPException(422, "دسته والد فعال نیست.")


def _assert_unique_taxonomy_title(
    db: Session,
    model,
    title: str,
    scope: dict,
    *,
    current_id: int | None = None,
    message: str = "عنوان تکراری در همین شاخه طبقه‌بندی وجود دارد.",
) -> None:
    query = db.query(model.title).filter_by(**scope)
    if current_id is not None:
        query = query.filter(model.id != current_id)
    existing = [row[0] for row in query.all()]
    if has_duplicate_label(existing, title):
        raise HTTPException(409, message)


def _validate_category_parent(db: Session, payload: ResourceCategoryInput, current_id: int | None = None):
    duplicate_query = db.query(models.ResourceCategory.id).filter_by(
        parent_id=payload.parent_id,
        track_scope=payload.track_scope,
        field_scope=payload.field_scope,
        slug=payload.slug,
    )
    if current_id is not None:
        duplicate_query = duplicate_query.filter(models.ResourceCategory.id != current_id)
    if duplicate_query.first():
        raise HTTPException(409, "این Slug در همین شاخه دسته‌بندی قبلاً ثبت شده است.")
    _assert_unique_taxonomy_title(
        db, models.ResourceCategory, payload.title,
        {"parent_id": payload.parent_id, "track_scope": payload.track_scope, "field_scope": payload.field_scope},
        current_id=current_id,
        message="دسته‌ای با همین عنوان پس از یکسان‌سازی حروف فارسی و عربی در این شاخه وجود دارد.",
    )
    if payload.parent_id is None:
        return
    parent = db.get(models.ResourceCategory, payload.parent_id)
    if parent is None or parent.status != "active" or parent.id == current_id:
        raise HTTPException(422, "دسته والد معتبر و فعال نیست.")
    if parent.track_scope and payload.track_scope != parent.track_scope:
        raise HTTPException(422, "دسته فرزند باید در مسیر آموزشی دسته والد قرار بگیرد.")
    if parent.field_scope and payload.field_scope != parent.field_scope:
        raise HTTPException(422, "دسته فرزند باید در گروه/رشته دسته والد قرار بگیرد.")
    cursor = parent
    visited: set[int] = set()
    while cursor is not None:
        if cursor.id in visited or cursor.id == current_id:
            raise HTTPException(422, "ایجاد چرخه در ساختار دسته‌بندی مجاز نیست.")
        visited.add(cursor.id)
        cursor = db.get(models.ResourceCategory, cursor.parent_id) if cursor.parent_id else None


@app.get("/resource-categories")
def public_resource_categories(
    track: str | None = None, field: str | None = None, db: Session = Depends(get_db)
):
    query = db.query(models.ResourceCategory).filter_by(status="active")
    if track or field:
        if not track or track not in {"olympiad", "konkur"}:
            raise HTTPException(422, "مسیر آموزشی معتبر نیست.")
        if field:
            try:
                validate_resource_taxonomy(track, field)
            except ValueError as exc:
                raise HTTPException(422, str(exc)) from exc
            query = query.filter(
                ((models.ResourceCategory.track_scope.is_(None)) & (models.ResourceCategory.field_scope.is_(None))) |
                ((models.ResourceCategory.track_scope == track) & (models.ResourceCategory.field_scope.is_(None))) |
                ((models.ResourceCategory.track_scope == track) & (models.ResourceCategory.field_scope == field))
            )
        else:
            query = query.filter(
                ((models.ResourceCategory.track_scope.is_(None)) & (models.ResourceCategory.field_scope.is_(None))) |
                ((models.ResourceCategory.track_scope == track) & (models.ResourceCategory.field_scope.is_(None)))
            )
    rows = query.order_by(models.ResourceCategory.sort_order, models.ResourceCategory.title).all()
    by_id = {row.id: row for row in rows}
    pairs = set(
        (item.resource_id, item.category_id)
        for item in db.query(models.LearningResourceCategory.resource_id, models.LearningResourceCategory.category_id)
        .join(models.LearningResource, models.LearningResource.id == models.LearningResourceCategory.resource_id)
        .filter(
            models.LearningResource.status == "published",
            models.LearningResource.publication_permission_status == "approved",
            models.LearningResource.access_level == "public",
        ).all()
    )
    pairs.update(
        (item.id, item.category_id) for item in _public_resource_query(db)
        .filter(models.LearningResource.category_id.is_not(None)).all()
    )
    descendant_resource_ids: dict[int, set[int]] = {}
    keep: set[int] = set()
    for resource_id, category_id in pairs:
        cursor = by_id.get(category_id)
        while cursor:
            keep.add(cursor.id)
            descendant_resource_ids.setdefault(cursor.id, set()).add(resource_id)
            cursor = by_id.get(cursor.parent_id) if cursor.parent_id else None
    return [
        {**_category_dict(row), "resource_count": len(descendant_resource_ids.get(row.id, set()))}
        for row in rows if row.id in keep
    ]


@app.get("/admin/resource-categories")
def admin_resource_categories(db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    return [_category_dict(row, include_focus_terms=True) for row in db.query(models.ResourceCategory).order_by(models.ResourceCategory.sort_order, models.ResourceCategory.id).all()]


@app.post("/admin/resource-categories", status_code=201)
def create_resource_category(payload: ResourceCategoryInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    _validate_category_parent(db, payload)
    row = models.ResourceCategory(**payload.model_dump())
    db.add(row)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "این Slug در همین شاخه دسته‌بندی قبلاً ثبت شده است.") from exc
    db.refresh(row)
    return _category_dict(row, include_focus_terms=True)


@app.put("/admin/resource-categories/{category_id}")
def update_resource_category(category_id: int, payload: ResourceCategoryInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.ResourceCategory, category_id)
    if row is None:
        raise HTTPException(404, "دسته‌بندی پیدا نشد.")
    _validate_category_parent(db, payload, current_id=category_id)
    children = db.query(models.ResourceCategory).filter_by(parent_id=category_id).all()
    if payload.status == "inactive":
        active_children = [child for child in children if child.status == "active"]
        linked_published = db.query(models.LearningResourceCategory.resource_id).join(
            models.LearningResource, models.LearningResource.id == models.LearningResourceCategory.resource_id
        ).filter(
            models.LearningResourceCategory.category_id == category_id,
            models.LearningResource.status == "published",
            models.LearningResource.publication_permission_status == "approved",
            models.LearningResource.access_level == "public",
        ).first()
        legacy_published = db.query(models.LearningResource.id).filter_by(
            category_id=category_id, status="published", publication_permission_status="approved"
        ).first()
        if active_children or linked_published or legacy_published:
            raise HTTPException(409, "برای غیرفعال‌کردن دسته، ابتدا زیر‌دسته‌های فعال و منابع منتشرشده را تعیین تکلیف کنید.")
    for child in children:
        if payload.track_scope and child.track_scope != payload.track_scope:
            raise HTTPException(409, "تغییر Scope دسته باعث ناسازگاری زیر‌دسته‌ها می‌شود.")
        if payload.field_scope and child.field_scope != payload.field_scope:
            raise HTTPException(409, "تغییر Scope دسته باعث ناسازگاری زیر‌دسته‌ها می‌شود.")
    attached_resources = db.query(models.LearningResource).join(
        models.LearningResourceCategory, models.LearningResourceCategory.resource_id == models.LearningResource.id
    ).filter(models.LearningResourceCategory.category_id == category_id).all()
    legacy_attached = db.query(models.LearningResource).filter_by(category_id=category_id).all()
    attached_resources = list({item.id: item for item in [*attached_resources, *legacy_attached]}.values())
    for resource in attached_resources:
        if payload.track_scope and resource.track != payload.track_scope:
            raise HTTPException(409, "تغییر مسیر دسته با منابع متصل سازگار نیست.")
        if payload.field_scope and resource.field != payload.field_scope:
            raise HTTPException(409, "تغییر گروه/رشته دسته با منابع متصل سازگار نیست.")
    affected_categories = _resource_category_subtree(db, row)
    old_paths = {item.id: _resource_category_public_paths(db, item) for item in affected_categories}
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    db.flush()
    for item in affected_categories:
        current_canonical = item.canonical_path
        if not current_canonical:
            continue
        new_paths = _resource_category_public_paths(db, item)
        for scope, previous_path in old_paths[item.id].items():
            if current_canonical == previous_path:
                item.canonical_path = new_paths.get(scope, f"/resources/{scope[0]}/{scope[1]}")
                break
    for item in affected_categories:
        new_paths = _resource_category_public_paths(db, item)
        for (track, field), source_path in old_paths[item.id].items():
            target_path = new_paths.get((track, field), f"/resources/{track}/{field}")
            if source_path != target_path:
                add_url_redirect(db, source_path, target_path, flatten_existing=True)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "این Slug در همین شاخه دسته‌بندی قبلاً ثبت شده است.") from exc
    db.refresh(row)
    return _category_dict(row, include_focus_terms=True)


@app.delete("/admin/resource-categories/{category_id}")
def delete_resource_category(category_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.ResourceCategory, category_id)
    if row is None:
        raise HTTPException(404, "دسته‌بندی پیدا نشد.")
    has_children = db.query(models.ResourceCategory.id).filter_by(parent_id=category_id).first()
    has_resources = db.query(models.LearningResourceCategory.resource_id).filter_by(category_id=category_id).first() or db.query(models.LearningResource.id).filter_by(category_id=category_id).first()
    if has_children or has_resources:
        raise HTTPException(409, "دسته دارای زیر‌دسته یا منبع است؛ ابتدا وابستگی‌ها را منتقل کنید.")
    db.delete(row)
    db.commit()
    return {"deleted": True}


def _topic_dict(row: models.ResourceTopic):
    return {
        "id": row.id, "parent_topic_id": row.parent_topic_id,
        "track_scope": row.track_scope, "field_scope": row.field_scope,
        "slug": row.slug, "title": row.title, "description": row.description,
        "status": row.status, "sort_order": row.sort_order,
    }


def _validate_resource_topic_parent(db: Session, payload: ResourceTopicInput, current_id: int | None = None):
    duplicate = db.query(models.ResourceTopic.id).filter_by(
        parent_topic_id=payload.parent_topic_id, track_scope=payload.track_scope,
        field_scope=payload.field_scope, slug=payload.slug,
    )
    if current_id is not None:
        duplicate = duplicate.filter(models.ResourceTopic.id != current_id)
    if duplicate.first():
        raise HTTPException(409, "این شناسه مبحث در همین شاخه قبلاً ثبت شده است.")
    _assert_unique_taxonomy_title(
        db, models.ResourceTopic, payload.title,
        {"parent_topic_id": payload.parent_topic_id, "track_scope": payload.track_scope, "field_scope": payload.field_scope},
        current_id=current_id,
        message="مبحثی با همین عنوان نرمال‌شده در این شاخه وجود دارد.",
    )
    if payload.parent_topic_id is None:
        return
    parent = db.get(models.ResourceTopic, payload.parent_topic_id)
    if parent is None or parent.status != "active" or parent.id == current_id:
        raise HTTPException(422, "مبحث والد معتبر و فعال نیست.")
    if parent.track_scope and payload.track_scope != parent.track_scope:
        raise HTTPException(422, "مبحث فرزند باید در مسیر آموزشی مبحث والد باشد.")
    if parent.field_scope and payload.field_scope != parent.field_scope:
        raise HTTPException(422, "مبحث فرزند باید در گروه/رشته مبحث والد باشد.")
    cursor = parent
    visited: set[int] = set()
    while cursor:
        if cursor.id in visited or cursor.id == current_id:
            raise HTTPException(422, "ایجاد چرخه در ساختار مباحث مجاز نیست.")
        visited.add(cursor.id)
        cursor = db.get(models.ResourceTopic, cursor.parent_topic_id) if cursor.parent_topic_id else None


@app.get("/resource-topics")
def public_resource_topics(track: str | None = None, field: str | None = None, db: Session = Depends(get_db)):
    query = db.query(models.ResourceTopic).filter_by(status="active")
    if track or field:
        if not track or track not in {"olympiad", "konkur"}:
            raise HTTPException(422, "مسیر آموزشی معتبر نیست.")
        if field:
            try:
                validate_resource_taxonomy(track, field)
            except ValueError as exc:
                raise HTTPException(422, str(exc)) from exc
            query = query.filter(
                ((models.ResourceTopic.track_scope.is_(None)) & (models.ResourceTopic.field_scope.is_(None))) |
                ((models.ResourceTopic.track_scope == track) & (models.ResourceTopic.field_scope.is_(None))) |
                ((models.ResourceTopic.track_scope == track) & (models.ResourceTopic.field_scope == field))
            )
        else:
            query = query.filter(
                ((models.ResourceTopic.track_scope.is_(None)) & (models.ResourceTopic.field_scope.is_(None))) |
                ((models.ResourceTopic.track_scope == track) & (models.ResourceTopic.field_scope.is_(None)))
            )
    rows = query.order_by(models.ResourceTopic.sort_order, models.ResourceTopic.title).all()
    by_id = {row.id: row for row in rows}
    pairs = db.query(models.LearningResourceTopic.resource_id, models.LearningResourceTopic.topic_id).join(
        models.LearningResource, models.LearningResource.id == models.LearningResourceTopic.resource_id
    ).filter(
        models.LearningResource.status == "published",
        models.LearningResource.publication_permission_status == "approved",
        models.LearningResource.access_level == "public",
    ).all()
    descendant_resource_ids: dict[int, set[int]] = {}
    keep: set[int] = set()
    for resource_id, topic_id in pairs:
        cursor = by_id.get(topic_id)
        while cursor:
            keep.add(cursor.id)
            descendant_resource_ids.setdefault(cursor.id, set()).add(resource_id)
            cursor = by_id.get(cursor.parent_topic_id) if cursor.parent_topic_id else None
    return [
        {**_topic_dict(row), "resource_count": len(descendant_resource_ids.get(row.id, set()))}
        for row in rows if row.id in keep
    ]


@app.get("/admin/resource-topics")
def admin_resource_topics(db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    return [_topic_dict(row) for row in db.query(models.ResourceTopic).order_by(models.ResourceTopic.sort_order, models.ResourceTopic.id).all()]


@app.post("/admin/resource-topics", status_code=201)
def create_resource_topic(payload: ResourceTopicInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    _validate_resource_topic_parent(db, payload)
    row = models.ResourceTopic(**payload.model_dump())
    db.add(row)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "این شناسه مبحث در همین شاخه قبلاً ثبت شده است.") from exc
    db.refresh(row)
    return _topic_dict(row)


@app.put("/admin/resource-topics/{topic_id}")
def update_resource_topic(topic_id: int, payload: ResourceTopicInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.ResourceTopic, topic_id)
    if row is None:
        raise HTTPException(404, "مبحث پیدا نشد.")
    _validate_resource_topic_parent(db, payload, current_id=topic_id)
    children = db.query(models.ResourceTopic).filter_by(parent_topic_id=topic_id).all()
    linked = db.query(models.LearningResourceTopic.resource_id).filter_by(topic_id=topic_id).first()
    if payload.status == "inactive" and (any(item.status == "active" for item in children) or linked):
        raise HTTPException(409, "ابتدا زیرمبحث‌ها و منابع متصل را تعیین تکلیف کنید.")
    for child in children:
        if payload.track_scope and child.track_scope != payload.track_scope:
            raise HTTPException(409, "تغییر مسیر مبحث با زیرمبحث‌ها سازگار نیست.")
        if payload.field_scope and child.field_scope != payload.field_scope:
            raise HTTPException(409, "تغییر گروه/رشته مبحث با زیرمبحث‌ها سازگار نیست.")
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return _topic_dict(row)


@app.delete("/admin/resource-topics/{topic_id}")
def delete_resource_topic(topic_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.ResourceTopic, topic_id)
    if row is None:
        raise HTTPException(404, "مبحث پیدا نشد.")
    if db.query(models.ResourceTopic.id).filter_by(parent_topic_id=topic_id).first() or db.query(models.LearningResourceTopic.resource_id).filter_by(topic_id=topic_id).first():
        raise HTTPException(409, "مبحث دارای زیرمبحث یا منبع متصل است.")
    db.delete(row)
    db.commit()
    return {"deleted": True}


@app.get("/resources")
def public_resources(
    track: str | None = None,
    field: str | None = None,
    category_id: int | None = Query(default=None, ge=1),
    topic_id: int | None = Query(default=None, ge=1),
    resource_kind: str | None = None,
    year: int | None = Query(default=None, ge=1300, le=2200),
    stage: str | None = Query(default=None, max_length=80),
    level: str | None = Query(default=None, max_length=40),
    audience: str | None = Query(default=None, max_length=80),
    round: str | None = Query(default=None, max_length=80),
    language: str | None = Query(default=None, max_length=40),
    author: str | None = Query(default=None, max_length=200),
    publisher: str | None = Query(default=None, max_length=200),
    exam_organization: str | None = Query(default=None, max_length=160),
    q: str | None = Query(default=None, max_length=120),
    page: int = Query(default=1, ge=1, le=10000),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = _public_resource_query(db)
    if track or field:
        if not track or track not in {"olympiad", "konkur"}:
            raise HTTPException(422, "مسیر آموزشی معتبر نیست.")
        if field:
            try:
                validate_resource_taxonomy(track, field)
            except ValueError as exc:
                raise HTTPException(422, str(exc)) from exc
            query = query.filter_by(track=track, field=field)
        else:
            query = query.filter_by(track=track)
    if category_id is not None:
        category = db.get(models.ResourceCategory, category_id)
        if category is None or category.status != "active":
            raise HTTPException(404, "category not found")
        query = query.filter(models.LearningResource.id.in_(
            db.query(models.LearningResourceCategory.resource_id).filter_by(category_id=category_id)
        ) | (models.LearningResource.category_id == category_id))
    if topic_id is not None:
        topic = db.get(models.ResourceTopic, topic_id)
        if topic is None or topic.status != "active":
            raise HTTPException(404, "topic not found")
        query = query.filter(models.LearningResource.id.in_(
            db.query(models.LearningResourceTopic.resource_id).filter_by(topic_id=topic_id)
        ))
    if resource_kind:
        if resource_kind not in {"book", "pdf", "handout", "sample_question", "problem_set", "past_exam", "past_exam_answer", "solution"}:
            raise HTTPException(422, "نوع منبع معتبر نیست.")
        query = query.filter_by(resource_kind=resource_kind)
    if year is not None:
        query = query.filter_by(year=year)
    if stage:
        query = query.filter(models.LearningResource.stage == normalize_taxonomy_display(stage))
    if level:
        query = query.filter(models.LearningResource.level == normalize_taxonomy_display(level))
    if audience:
        query = query.filter(models.LearningResource.audience == normalize_taxonomy_display(audience))
    if round:
        query = query.filter(models.LearningResource.round == normalize_taxonomy_display(round))
    if language:
        query = query.filter(models.LearningResource.language == normalize_taxonomy_display(language))
    query = _apply_public_search(query, author, models.LearningResource.author)
    query = _apply_public_search(query, publisher, models.LearningResource.publisher)
    query = _apply_public_search(query, exam_organization, models.LearningResource.exam_organization)
    if q:
        pattern = _normalized_search_pattern(q)
        topic_matches = db.query(models.LearningResourceTopic.resource_id).join(
            models.ResourceTopic, models.ResourceTopic.id == models.LearningResourceTopic.topic_id
        ).filter(_normalized_search_expression(models.ResourceTopic.title).ilike(pattern, escape="\\"))
        query = query.filter(or_(
            _normalized_search_expression(models.LearningResource.title).ilike(pattern, escape="\\"),
            _normalized_search_expression(models.LearningResource.description).ilike(pattern, escape="\\"),
            _normalized_search_expression(models.LearningResource.topic).ilike(pattern, escape="\\"),
            models.LearningResource.id.in_(topic_matches),
        ))
    validate_public_pagination(page, page_size)
    total = query.count()
    rows = (
        query.order_by(models.LearningResource.updated_at.desc(), models.LearningResource.id.desc())
        .offset((page - 1) * page_size).limit(page_size).all()
    )
    return {
        "items": public_resource_dicts(rows, db),
        "pagination": {"page": page, "page_size": page_size, "total": total, "pages": (total + page_size - 1) // page_size},
    }

@app.get("/resources/{track}/{field}/items/{slug}")
def public_resource(track: str, field: str, slug: str, db: Session = Depends(get_db)):
    try:
        validate_resource_taxonomy(track, field)
    except ValueError as exc:
        raise HTTPException(404, "resource not found") from exc
    row = _public_resource_query(db).filter_by(slug=slug, track=track, field=field).first()
    if not row:
        raise HTTPException(404, "resource not found")
    data = resource_dict(row, public=True, db=db)
    attachments = db.query(models.ResourceAttachment).filter_by(
        resource_id=row.id, status="published", publication_permission_status="approved"
    ).order_by(models.ResourceAttachment.sort_order, models.ResourceAttachment.id).all()
    data["attachments"] = [
        resource_attachment_dict(item, public=True, track=track, field=field, slug=slug)
        for item in attachments
    ]
    related_query = _public_resource_query(db).filter(
        models.LearningResource.id != row.id,
        models.LearningResource.track == track,
        models.LearningResource.field == field,
    )
    related_conditions = []
    if data["topic_ids"]:
        related_conditions.append(models.LearningResource.id.in_(
            db.query(models.LearningResourceTopic.resource_id).filter(
                models.LearningResourceTopic.topic_id.in_(data["topic_ids"])
            )
        ))
    if data["category_ids"]:
        related_conditions.append(models.LearningResource.id.in_(
            db.query(models.LearningResourceCategory.resource_id).filter(
                models.LearningResourceCategory.category_id.in_(data["category_ids"])
            )
        ))
    if related_conditions:
        related_query = related_query.filter(or_(*related_conditions))
    related = related_query.order_by(models.LearningResource.id.desc()).limit(6).all()
    data["related_resources"] = [
        {
            "id": item.id, "slug": item.slug, "title": item.title,
            "description": item.description, "resource_kind": item.resource_kind,
            "resource_type": item.resource_type, "year": item.year, "author": item.author,
        }
        for item in related
    ]
    return data


def _stored_attachment_path(storage_key: str | None) -> Path | None:
    if not storage_key or not re.fullmatch(r"[a-f0-9]{32}[.]pdf", storage_key):
        return None
    return MEDIA_DIR / "resources" / "attachments" / storage_key


@app.get("/admin/resources/{resource_id}/attachments/{attachment_id}/download")
def admin_download_resource_attachment(resource_id: int, attachment_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    attachment = db.query(models.ResourceAttachment).filter_by(id=attachment_id, resource_id=resource_id).first()
    if attachment is None:
        raise HTTPException(404, "resource attachment not found")
    path = _stored_attachment_path(attachment.storage_key)
    if path is None or not path.is_file():
        raise HTTPException(404, "resource attachment file not found")
    return FileResponse(
        path, media_type="application/pdf", filename=attachment.original_filename,
        headers={"X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store"},
    )


@app.get("/resources/{track}/{field}/items/{slug}/attachments/{attachment_id}/download")
def download_resource_attachment(track: str, field: str, slug: str, attachment_id: int, db: Session = Depends(get_db)):
    try:
        validate_resource_taxonomy(track, field)
    except ValueError as exc:
        raise HTTPException(404, "resource not found") from exc
    resource = _public_resource_query(db).filter_by(slug=slug, track=track, field=field).first()
    if resource is None:
        raise HTTPException(404, "resource not found")
    attachment = db.query(models.ResourceAttachment).filter_by(
        id=attachment_id, resource_id=resource.id, status="published", publication_permission_status="approved"
    ).first()
    if attachment is None:
        raise HTTPException(404, "resource attachment not found")
    path = _stored_attachment_path(attachment.storage_key)
    if path is None or not path.is_file():
        raise HTTPException(404, "resource attachment file not found")
    return FileResponse(
        path, media_type="application/pdf", filename=attachment.original_filename,
        headers={"X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store"},
    )


def _stored_pdf_path(storage_key: str | None) -> Path | None:
    if not storage_key or not re.fullmatch(r"[a-f0-9]{32}[.]pdf", storage_key):
        return None
    return MEDIA_DIR / "resources" / storage_key


@app.get("/resources/{slug}/download")
def download_resource_pdf(slug: str, db: Session = Depends(get_db)):
    row = _public_resource_query(db).filter_by(slug=slug, resource_type="pdf").first()
    if not row:
        raise HTTPException(404, "resource not found")
    path = _stored_pdf_path(row.pdf_storage_key)
    if path is None or not path.is_file():
        raise HTTPException(404, "resource file not found")
    return FileResponse(
        path, media_type="application/pdf", filename=f"{row.slug}.pdf",
        headers={"X-Robots-Tag": "noindex, nofollow", "Cache-Control": "private, no-store"},
    )


@app.get("/admin/resources")
def admin_resources(db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    resources = db.query(models.LearningResource).order_by(models.LearningResource.id.desc()).all()
    result = []
    for row in resources:
        data = resource_dict(row, include_focus_terms=True, db=db)
        data["attachments"] = [
            resource_attachment_dict(item)
            for item in db.query(models.ResourceAttachment).filter_by(resource_id=row.id).order_by(models.ResourceAttachment.sort_order, models.ResourceAttachment.id).all()
        ]
        result.append(data)
    return result


@app.get("/admin/resources/{resource_id}/attachments")
def admin_resource_attachments(resource_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    if db.get(models.LearningResource, resource_id) is None:
        raise HTTPException(404, "resource not found")
    rows = db.query(models.ResourceAttachment).filter_by(resource_id=resource_id).order_by(models.ResourceAttachment.sort_order, models.ResourceAttachment.id).all()
    return [resource_attachment_dict(row) for row in rows]


@app.post("/admin/resources/{resource_id}/attachments", status_code=201)
async def upload_resource_attachment(
    resource_id: int,
    file: UploadFile = File(...),
    display_title: str = Form(...),
    description: str = Form(""),
    attachment_kind: Literal["booklet", "answer_key", "solution", "supplement"] = Form("supplement"),
    sort_order: int = Form(0),
    status: Literal["draft", "published"] = Form("draft"),
    publication_permission_status: Literal["unknown", "under_review", "approved", "rejected", "revoked"] = Form("unknown"),
    permission_reference: str | None = Form(None),
    permission_note: str | None = Form(None),
    pdf_title: str | None = Form(None),
    pdf_author: str | None = Form(None),
    pdf_subject: str | None = Form(None),
    pdf_keywords: str = Form(""),
    pdf_language: str | None = Form(None),
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    resource = db.get(models.LearningResource, resource_id)
    if resource is None:
        raise HTTPException(404, "resource not found")
    if file.content_type != "application/pdf":
        raise HTTPException(415, "فقط فایل PDF پذیرفته می‌شود.")
    if status == "published" and publication_permission_status != "approved":
        raise HTTPException(422, "انتشار ضمیمه بدون تأیید صریح مجوز مجاز نیست.")
    if publication_permission_status == "approved" and not ((permission_reference or "").strip() or (permission_note or "").strip()):
        raise HTTPException(422, "برای تأیید مجوز ضمیمه باید مرجع یا یادداشت مستند ثبت شود.")
    if permission_reference:
        parsed = urlsplit(permission_reference)
        if parsed.scheme != "https" or not parsed.netloc or parsed.username or parsed.password:
            raise HTTPException(422, "مرجع مجوز باید یک نشانی HTTPS معتبر باشد.")
    if (
        not display_title.strip() or len(display_title) > 240 or len(description) > 5000
        or len(pdf_title or "") > 240 or len(pdf_author or "") > 200 or len(pdf_subject or "") > 320
        or len(pdf_language or "") > 40 or len(pdf_keywords) > 4000
        or sort_order < 0 or sort_order > 100000
    ):
        raise HTTPException(422, "مشخصات ضمیمه معتبر نیست.")
    content = await file.read(MAX_PDF_BYTES + 1)
    if len(content) > MAX_PDF_BYTES:
        raise HTTPException(413, "حجم PDF نباید بیشتر از ۲۵ مگابایت باشد.")
    if not content.startswith(b"%PDF-") or b"%%EOF" not in content[-2048:]:
        raise HTTPException(415, "ساختار فایل PDF معتبر نیست.")
    original = re.split(r"[\\/]", file.filename or "attachment.pdf")[-1]
    original = re.sub(r"[\x00-\x1f\x7f]", "", original).strip()[:255] or "attachment.pdf"
    storage_key = f"{uuid4().hex}.pdf"
    directory = MEDIA_DIR / "resources" / "attachments"
    directory.mkdir(parents=True, exist_ok=True)
    target = directory / storage_key
    target.write_bytes(content)
    row = models.ResourceAttachment(
        resource_id=resource_id, storage_key=storage_key, original_filename=original,
        display_title=display_title.strip(), description=description.strip(),
        attachment_kind=attachment_kind, media_type="application/pdf", size_bytes=len(content),
        sort_order=sort_order, status=status,
        publication_permission_status=publication_permission_status,
        permission_reference=permission_reference, permission_note=permission_note,
        pdf_title=(pdf_title or "").strip() or None,
        pdf_author=(pdf_author or "").strip() or None,
        pdf_subject=(pdf_subject or "").strip() or None,
        pdf_keywords=[item.strip()[:80] for item in pdf_keywords.split(",") if item.strip()][:40],
        pdf_language=(pdf_language or "").strip() or None,
    )
    db.add(row)
    try:
        db.commit()
    except Exception:
        db.rollback()
        target.unlink(missing_ok=True)
        raise
    db.refresh(row)
    return resource_attachment_dict(row)


@app.put("/admin/resources/{resource_id}/attachments/{attachment_id}")
def update_resource_attachment(
    resource_id: int, attachment_id: int, payload: ResourceAttachmentInput,
    db: Session = Depends(get_db), _: dict = Depends(require_admin),
):
    row = db.query(models.ResourceAttachment).filter_by(id=attachment_id, resource_id=resource_id).first()
    if row is None:
        raise HTTPException(404, "resource attachment not found")
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    db.commit()
    db.refresh(row)
    return resource_attachment_dict(row)


@app.delete("/admin/resources/{resource_id}/attachments/{attachment_id}")
def delete_resource_attachment(resource_id: int, attachment_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.query(models.ResourceAttachment).filter_by(id=attachment_id, resource_id=resource_id).first()
    if row is None:
        raise HTTPException(404, "resource attachment not found")
    path = _stored_attachment_path(row.storage_key)
    db.delete(row)
    db.commit()
    if path:
        path.unlink(missing_ok=True)
    return {"deleted": True}


@app.post("/admin/resources", status_code=201)
def create_resource(payload: LearningResourceInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    if payload.resource_type == "pdf" and payload.status == "published":
        raise HTTPException(422, "ابتدا PDF را روی رکورد پیش‌نویس بارگذاری کنید و سپس آن را منتشر کنید.")
    category_ids = payload.category_ids if payload.category_ids is not None else ([payload.category_id] if payload.category_id else [])
    topic_ids = payload.topic_ids or []
    _validate_resource_categories(db, category_ids, payload.track, payload.field)
    _validate_resource_topics(db, topic_ids, payload.track, payload.field)
    row = models.LearningResource(**payload.model_dump(exclude={"category_ids", "topic_ids"}))
    row.category_id = category_ids[0] if category_ids else None
    db.add(row)
    db.flush()
    _sync_resource_relations(db, row, category_ids, topic_ids)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "این Slug منبع قبلاً ثبت شده است.") from exc
    db.refresh(row)
    return resource_dict(row, include_focus_terms=True, db=db)


@app.put("/admin/resources/{resource_id}")
def update_resource(resource_id: int, payload: LearningResourceInput, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.LearningResource, resource_id)
    if not row:
        raise HTTPException(404, "resource not found")
    category_ids = payload.category_ids if payload.category_ids is not None else ([payload.category_id] if payload.category_id else [])
    topic_ids = payload.topic_ids or []
    _validate_resource_categories(db, category_ids, payload.track, payload.field)
    _validate_resource_topics(db, topic_ids, payload.track, payload.field)
    if payload.status == "published" and payload.resource_type == "pdf":
        stored = _stored_pdf_path(row.pdf_storage_key)
        if stored is None or not stored.is_file():
            raise HTTPException(422, "برای انتشار PDF ابتدا فایل معتبر آن را بارگذاری کنید.")
    old_path = f"/resources/{row.track}/{row.field}/items/{row.slug}"
    new_path = f"/resources/{payload.track}/{payload.field}/items/{payload.slug}"
    if old_path != new_path:
        if payload.canonical_path in (None, old_path):
            payload.canonical_path = new_path
        add_url_redirect(db, old_path, new_path, flatten_existing=True)
    for key, value in payload.model_dump(exclude={"category_ids", "topic_ids"}).items():
        setattr(row, key, value)
    _sync_resource_relations(db, row, category_ids, topic_ids)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "این Slug منبع قبلاً ثبت شده است.") from exc
    db.refresh(row)
    return resource_dict(row, include_focus_terms=True, db=db)


@app.put("/admin/resources/{resource_id}/pdf", status_code=200)
async def upload_resource_pdf(
    resource_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _: dict = Depends(require_admin),
):
    row = db.get(models.LearningResource, resource_id)
    if not row:
        raise HTTPException(404, "resource not found")
    if row.resource_type != "pdf":
        raise HTTPException(422, "فقط منبع از نوع PDF فایل می‌پذیرد.")
    if file.content_type != "application/pdf":
        raise HTTPException(415, "فقط فایل PDF پذیرفته می‌شود.")
    content = await file.read(MAX_PDF_BYTES + 1)
    if len(content) > MAX_PDF_BYTES:
        raise HTTPException(413, "حجم PDF نباید بیشتر از ۲۵ مگابایت باشد.")
    if not content.startswith(b"%PDF-") or b"%%EOF" not in content[-2048:]:
        raise HTTPException(415, "ساختار فایل PDF معتبر نیست.")
    directory = MEDIA_DIR / "resources"
    directory.mkdir(parents=True, exist_ok=True)
    storage_key = f"{uuid4().hex}.pdf"
    target = directory / storage_key
    target.write_bytes(content)
    old_path = _stored_pdf_path(row.pdf_storage_key)
    row.pdf_storage_key = storage_key
    try:
        db.commit()
    except Exception:
        db.rollback()
        target.unlink(missing_ok=True)
        raise
    if old_path and old_path != target:
        old_path.unlink(missing_ok=True)
    db.refresh(row)
    return {"uploaded": True, "pdf_attached": True}


@app.delete("/admin/resources/{resource_id}")
def delete_resource(resource_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.LearningResource, resource_id)
    if not row:
        raise HTTPException(404, "resource not found")
    old_path = _stored_pdf_path(row.pdf_storage_key)
    attachment_paths = [
        _stored_attachment_path(item.storage_key)
        for item in db.query(models.ResourceAttachment).filter_by(resource_id=resource_id).all()
    ]
    db.delete(row)
    db.commit()
    if old_path:
        old_path.unlink(missing_ok=True)
    for attachment_path in attachment_paths:
        if attachment_path:
            attachment_path.unlink(missing_ok=True)
    return {"deleted": True}
