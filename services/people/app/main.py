import httpx
from datetime import datetime, timezone
import os
import re
from urllib.parse import urlsplit

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy import case, func, inspect, or_, text
from sqlalchemy.orm import Session, selectinload

from app.config import settings
from app.cache_policy import install_people_cache_middleware
from app.db import engine, get_db
from app import models
from app.search_normalization import normalize_search_text

app = FastAPI(title=f"Chekad {settings.service_name}", version="0.4.0")
install_people_cache_middleware(app, settings)

MENTOR_TRACK_LABELS = {
    "entrance_exam": ("مشاوره کنکور", 1),
    "physics_olympiad": ("المپیاد فیزیک", 2),
    "computer_olympiad": ("المپیاد کامپیوتر", 3),
}


MAX_PUBLIC_PAGE_OFFSET = 100_000
_SEARCH_CHARACTER_REPLACEMENTS = (
    ("ي", "ی"), ("ى", "ی"), ("ك", "ک"), ("ۀ", "ه"), ("ة", "ه"),
    ("ؤ", "و"), ("إ", "ا"), ("أ", "ا"), ("ـ", ""),
    ("‌", " "), ("‍", " "),
    ("\u00a0", " "), ("\u2000", " "), ("\u2001", " "),
    ("\u2002", " "), ("\u2003", " "), ("\u2004", " "),
    ("\u2005", " "), ("\u2006", " "), ("\u2007", " "),
    ("\u2008", " "), ("\u2009", " "), ("\u200a", " "),
    ("\u202f", " "), ("\u205f", " "), ("\u3000", " "),
)
_SEARCH_MARKS = tuple(chr(codepoint) for codepoint in (*range(0x064B, 0x0660), 0x0670))


def _normalized_search_expression(column):
    """Normalize stored profile text with the same Arabic/Persian rules as Content."""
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


def _apply_public_search(query, value: str | None, *columns):
    normalized = normalize_search_text(value or "")
    if not normalized:
        return query
    escaped = normalized.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    pattern = f"%{escaped}%"
    return query.filter(or_(*[
        _normalized_search_expression(column).ilike(pattern, escape="\\")
        for column in columns if column is not None
    ]))


def validate_public_offset(offset: int) -> None:
    if offset > MAX_PUBLIC_PAGE_OFFSET:
        raise HTTPException(422, "صفحه‌بندی خارج از محدوده مجاز است.")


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
            schema = inspect(connection)
            missing_tables = []
            missing_columns = {}
            for model in (models.Mentor, models.Tutor, models.MentorTrack):
                table_name = model.__tablename__
                if not schema.has_table(table_name):
                    missing_tables.append(table_name)
                    continue
                existing_columns = {column["name"] for column in schema.get_columns(table_name)}
                required_columns = {column.name for column in model.__table__.columns}
                missing = sorted(required_columns - existing_columns)
                if missing:
                    missing_columns[table_name] = missing
            if not schema.has_table(models.mentor_track_assignments.name):
                missing_tables.append(models.mentor_track_assignments.name)
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail={"status": "not_ready", "service": settings.service_name, "dependency": "database"},
        ) from exc
    if missing_tables or missing_columns:
        raise HTTPException(
            status_code=503,
            detail={
                "status": "not_ready",
                "service": settings.service_name,
                "dependency": "schema",
                "missing_tables": missing_tables,
                "missing_columns": missing_columns,
            },
        )
    return {"status": "ok", "service": settings.service_name, "db": "ok", "schema": "ok"}


def is_allowed_canonical_path(value: str) -> bool:
    static_paths = {
        "/", "/about", "/contact", "/privacy", "/terms", "/olympiads/physics",
        "/olympiads/computer", "/mentorship", "/mentorship/apply", "/tutoring",
        "/exams", "/blog",
    }
    if value in static_paths:
        return True
    if re.fullmatch(r"/(?:blog|exams|pages)/[a-z0-9]+(?:-[a-z0-9]+)*", value):
        return True
    return bool(re.fullmatch(r"/(?:tutoring|mentorship)/[1-9][0-9]*", value))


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
            or not is_allowed_canonical_path(value)
        ):
            raise ValueError("Canonical باید مسیر داخلی عمومی و شناخته‌شده باشد.")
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


def person_dict(
    person,
    *,
    include_focus_terms: bool = False,
    include_admin_fields: bool = False,
):
    fields = [
        "id", "first_name", "last_name", "field", "bio", "achievements",
        "specialties", "experience", "image_url", "image_alt", "medals", "education",
        "teaching_topics", "teaching_method", "sample_lesson_title", "sample_lesson_url",
        "mentor_track", "seo_title", "seo_description", "canonical_path", "robots_index",
        "robots_follow", "og_title", "og_description", "og_image_url", "og_image_alt",
        "credentials_verified", "credentials_verified_at",
    ]
    if include_admin_fields:
        fields.extend([
            "capacity", "current_load", "status", "is_public",
            "credentials_verified_by", "credentials_verification_note",
        ])
    data = {key: getattr(person, key, None) for key in fields}
    if not include_admin_fields and not data.get("credentials_verified"):
        for field in ("achievements", "experience", "medals", "education"):
            data[field] = None
    data["seo_updated_at"] = getattr(person, "updated_at", None)
    if include_focus_terms:
        data["focus_terms"] = getattr(person, "focus_terms", []) or []
    tracks = getattr(person, "tracks", None)
    data["mentor_tracks"] = [track.code for track in sorted(tracks, key=lambda item: item.sort_order)] if tracks else []
    return data


class PersonInput(SEOInput):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    field: str = Field(pattern="^(physics|computer)$")
    mentor_track: str | None = Field(default=None, pattern="^(entrance_exam|physics_olympiad|computer_olympiad)$")
    bio: str | None = None
    achievements: str | None = None
    specialties: str | None = None
    experience: str | None = None
    image_url: str | None = None
    image_alt: str | None = Field(default=None, max_length=250)
    medals: str | None = None
    education: str | None = None
    credentials_verified: bool = False
    credentials_verification_note: str | None = Field(default=None, max_length=2000)
    capacity: int = Field(default=3, ge=0, le=100)
    status: str = Field(default="active", pattern="^(active|inactive|paused)$")
    is_public: bool = True

    @field_validator("credentials_verification_note")
    @classmethod
    def normalize_credentials_verification_note(cls, value):
        normalized = value.strip() if value else None
        return normalized or None

    @model_validator(mode="after")
    def require_evidence_note_for_verified_credentials(self):
        if self.credentials_verified and len(self.credentials_verification_note or "") < 10:
            raise ValueError("برای تأیید سوابق و مدارک، یادداشت مستند حداقل ۱۰ نویسه‌ای لازم است.")
        return self


class TutorInput(PersonInput):
    teaching_topics: str | None = Field(default=None, max_length=4000)
    teaching_method: str | None = Field(default=None, max_length=5000)
    sample_lesson_title: str | None = Field(default=None, max_length=200)
    sample_lesson_url: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def validate_tutor_indexing(self):
        if self.robots_index and (not self.is_public or self.status != "active"):
            raise ValueError("فقط پروفایل مدرس فعال و عمومی می‌تواند قابل ایندکس باشد.")
        if self.canonical_path and not re.fullmatch(r"/tutoring/[1-9][0-9]*", self.canonical_path):
            raise ValueError("Canonical مدرس باید مسیر عمومی پروفایل خودش باشد.")
        return self


class MentorInput(PersonInput):
    # The subject is optional for advisory profiles such as general entrance-exam guidance.
    field: str | None = Field(default=None, pattern="^(physics|computer)$")
    mentor_tracks: list[str] = Field(default_factory=list, max_length=3)

    @model_validator(mode="after")
    def validate_mentor_indexing(self):
        if self.canonical_path and not re.fullmatch(r"/mentorship/[1-9][0-9]*", self.canonical_path):
            raise ValueError("Canonical مشاور باید مسیر عمومی پروفایل خودش باشد.")
        if self.robots_index:
            if not self.is_public or self.status != "active":
                raise ValueError("فقط پروفایل مشاور فعال و عمومی می‌تواند ایندکس شود.")
            if not self.canonical_path:
                raise ValueError("برای ایندکس پروفایل مشاور باید Canonical آن ثبت شده باشد.")
        return self

    @field_validator("mentor_tracks")
    @classmethod
    def validate_mentor_tracks(cls, values: list[str]) -> list[str]:
        allowed = set(MENTOR_TRACK_LABELS)
        if len(values) != len(set(values)):
            raise ValueError("زمینه مشاوره تکراری است.")
        unknown = sorted(set(values) - allowed)
        if unknown:
            raise ValueError("یکی از زمینه‌های مشاوره معتبر نیست.")
        return values


def apply_credentials_verification(person, *, verified: bool, admin: dict, was_verified: bool = False) -> None:
    """Stamp verification server-side and clear it when credentials are not approved."""
    person.credentials_verified = verified
    if verified:
        if not was_verified or person.credentials_verified_at is None:
            person.credentials_verified_at = datetime.now(timezone.utc)
            person.credentials_verified_by = admin["id"]
    else:
        person.credentials_verified_at = None
        person.credentials_verified_by = None


def safe_image(value):
    if not is_allowed_image_url(value):
        raise HTTPException(422, "نشانی تصویر باید رسانه داخلی یا HTTPS روی دامنه مجاز باشد.")


def safe_external_url(value: str | None):
    if not value:
        return
    parsed = urlsplit(value.strip())
    if parsed.scheme != "https" or not parsed.netloc or parsed.username or parsed.password:
        raise HTTPException(422, "نشانی نمونه تدریس باید یک پیوند HTTPS معتبر باشد.")


def resolve_track_codes(payload: MentorInput) -> list[str]:
    codes = list(payload.mentor_tracks)
    # Backwards compatibility: older clients still submit the scalar mentor_track.
    if not codes and payload.mentor_track:
        codes = [payload.mentor_track]
    if payload.is_public and not codes:
        raise HTTPException(422, "برای انتشار مشاور، دست‌کم یک زمینه مشاوره انتخاب کنید.")
    unknown = sorted(set(codes) - set(MENTOR_TRACK_LABELS))
    if unknown:
        raise HTTPException(422, "یکی از زمینه‌های مشاوره معتبر نیست.")
    if len(codes) != len(set(codes)):
        raise HTTPException(422, "زمینه مشاوره تکراری است.")
    return codes


def assign_mentor_tracks(db: Session, mentor: models.Mentor, codes: list[str]) -> None:
    selected = []
    for code in codes:
        label, sort_order = MENTOR_TRACK_LABELS[code]
        track = db.get(models.MentorTrack, code)
        if track is None:
            track = models.MentorTrack(code=code, label=label, sort_order=sort_order)
            db.add(track)
            db.flush()
        selected.append(track)
    mentor.tracks = selected
    # Retain the first selected track in the old scalar column for legacy consumers.
    mentor.mentor_track = codes[0] if codes else None


def mentor_base_query(db: Session):
    return (
        db.query(models.Mentor)
        .options(selectinload(models.Mentor.tracks))
        .filter(models.Mentor.is_public.is_(True), models.Mentor.status == "active")
    )


def validate_track_filters(values: list[str]) -> list[str]:
    selected = list(dict.fromkeys(values))
    unknown = sorted(set(selected) - set(MENTOR_TRACK_LABELS))
    if unknown:
        raise HTTPException(422, "فیلتر زمینه مشاوره معتبر نیست.")
    return selected


def apply_mentor_filters(query, field: str | None, tracks: list[str], search: str | None):
    if field:
        if field not in {"physics", "computer"}:
            raise HTTPException(422, "فیلتر رشته علمی معتبر نیست.")
        corresponding_track = "physics_olympiad" if field == "physics" else "computer_olympiad"
        query = query.filter(
            or_(
                models.Mentor.field == field,
                models.Mentor.tracks.any(models.MentorTrack.code == corresponding_track),
            )
        )
    if tracks:
        query = query.filter(models.Mentor.tracks.any(models.MentorTrack.code.in_(tracks)))
    term = (search or "").strip()
    if len(term) > 100:
        raise HTTPException(422, "عبارت جست‌وجو نباید بیشتر از ۱۰۰ نویسه باشد.")
    return _apply_public_search(
        query, term,
        models.Mentor.first_name, models.Mentor.last_name, models.Mentor.bio,
        models.Mentor.specialties,
        case((models.Mentor.credentials_verified.is_(True), models.Mentor.experience)),
        case((models.Mentor.credentials_verified.is_(True), models.Mentor.achievements)),
        case((models.Mentor.credentials_verified.is_(True), models.Mentor.medals)),
        case((models.Mentor.credentials_verified.is_(True), models.Mentor.education)),
    )


@app.get("/mentors/search")
def search_mentors(
    field: str | None = None,
    mentor_tracks: list[str] = Query(default=[], max_length=3),
    q: str | None = Query(default=None, max_length=100),
    offset: int = Query(default=0, ge=0, le=MAX_PUBLIC_PAGE_OFFSET),
    limit: int = Query(default=24, ge=1, le=100),
    db: Session = Depends(get_db),
):
    tracks = validate_track_filters(mentor_tracks)
    validate_public_offset(offset)
    base = mentor_base_query(db)
    filtered = apply_mentor_filters(base, field, tracks, q)
    total = filtered.order_by(None).count()
    items = (
        filtered.order_by(models.Mentor.id)
        .offset(offset)
        .limit(limit)
        .all()
    )

    public_base = mentor_base_query(db)
    facets = {
        "all": public_base.count(),
        "entrance_exam": public_base.filter(models.Mentor.tracks.any(models.MentorTrack.code == "entrance_exam")).count(),
        "physics_olympiad": public_base.filter(models.Mentor.tracks.any(models.MentorTrack.code == "physics_olympiad")).count(),
        "computer_olympiad": public_base.filter(models.Mentor.tracks.any(models.MentorTrack.code == "computer_olympiad")).count(),
    }
    return {
        "items": [person_dict(person) for person in items],
        "total": total,
        "facets": facets,
        "offset": offset,
        "limit": limit,
        "page": (offset // limit) + 1,
        "page_size": limit,
        "pages": (total + limit - 1) // limit,
    }


@app.get("/mentors")
def list_mentors(
    field: str | None = None,
    mentor_track: str | None = None,
    mentor_tracks: list[str] = Query(default=[], max_length=3),
    offset: int = Query(default=0, ge=0, le=MAX_PUBLIC_PAGE_OFFSET),
    limit: int = Query(default=100, ge=1, le=100),
    db: Session = Depends(get_db),
):
    requested = list(mentor_tracks)
    if mentor_track:
        requested.append(mentor_track)
    tracks = validate_track_filters(requested)
    validate_public_offset(offset)
    query = apply_mentor_filters(mentor_base_query(db), field, tracks, None)
    return [person_dict(person) for person in query.order_by(models.Mentor.id).offset(offset).limit(limit).all()]


@app.get("/mentors/{person_id}")
def get_mentor(person_id: int, db: Session = Depends(get_db)):
    person = (
        mentor_base_query(db)
        .filter(models.Mentor.id == person_id)
        .first()
    )
    if not person:
        raise HTTPException(404, "mentor not found")
    return person_dict(person)


@app.get("/tutors")
def list_tutors(
    field: str | None = None,
    offset: int = Query(default=0, ge=0, le=MAX_PUBLIC_PAGE_OFFSET),
    limit: int = Query(default=100, ge=1, le=100),
    db: Session = Depends(get_db),
):
    validate_public_offset(offset)
    query = db.query(models.Tutor).filter(models.Tutor.is_public.is_(True), models.Tutor.status == "active")
    if field:
        if field not in {"physics", "computer"}:
            raise HTTPException(422, "فیلتر رشته علمی معتبر نیست.")
        query = query.filter(models.Tutor.field == field)
    return [person_dict(person) for person in query.order_by(models.Tutor.id).offset(offset).limit(limit).all()]


@app.get("/tutors/search")
def search_tutors(
    field: str | None = None,
    q: str | None = Query(default=None, max_length=100),
    offset: int = Query(default=0, ge=0, le=MAX_PUBLIC_PAGE_OFFSET),
    limit: int = Query(default=12, ge=1, le=100),
    db: Session = Depends(get_db),
):
    validate_public_offset(offset)
    if field and field not in {"physics", "computer"}:
        raise HTTPException(422, "فیلتر رشته علمی معتبر نیست.")
    query = db.query(models.Tutor).filter(models.Tutor.is_public.is_(True), models.Tutor.status == "active")
    if field:
        query = query.filter(models.Tutor.field == field)
    query = _apply_public_search(
        query, q, models.Tutor.first_name, models.Tutor.last_name, models.Tutor.bio,
        models.Tutor.specialties,
        case((models.Tutor.credentials_verified.is_(True), models.Tutor.experience)),
        case((models.Tutor.credentials_verified.is_(True), models.Tutor.education)),
        case((models.Tutor.credentials_verified.is_(True), models.Tutor.medals)),
        models.Tutor.teaching_topics, models.Tutor.teaching_method,
    )
    total = query.count()
    items = query.order_by(models.Tutor.id).offset(offset).limit(limit).all()
    return {
        "items": [person_dict(person) for person in items],
        "total": total,
        "offset": offset,
        "limit": limit,
        "page": (offset // limit) + 1,
        "page_size": limit,
        "pages": (total + limit - 1) // limit,
    }


@app.get("/tutors/{person_id}")
def get_tutor(person_id: int, db: Session = Depends(get_db)):
    person = db.query(models.Tutor).filter_by(id=person_id, is_public=True, status="active").first()
    if not person:
        raise HTTPException(404, "tutor not found")
    return person_dict(person)


@app.get("/admin/mentors")
def admin_mentors(db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    rows = (
        db.query(models.Mentor)
        .options(selectinload(models.Mentor.tracks))
        .order_by(models.Mentor.id.desc())
        .all()
    )
    return [person_dict(person, include_focus_terms=True, include_admin_fields=True) for person in rows]


@app.post("/admin/mentors", status_code=201)
def create_mentor(payload: MentorInput, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    safe_image(payload.image_url)
    if payload.canonical_path or payload.robots_index:
        raise HTTPException(422, "پروفایل مشاور پس از ایجاد شناسه قابل ایندکس می‌شود.")
    codes = resolve_track_codes(payload)
    row = models.Mentor(**payload.model_dump(exclude={"mentor_tracks"}))
    apply_credentials_verification(row, verified=payload.credentials_verified, admin=admin)
    db.add(row)
    assign_mentor_tracks(db, row, codes)
    db.commit()
    db.refresh(row)
    return person_dict(row, include_focus_terms=True, include_admin_fields=True)


@app.put("/admin/mentors/{person_id}")
def update_mentor(person_id: int, payload: MentorInput, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    safe_image(payload.image_url)
    codes = resolve_track_codes(payload)
    row = db.get(models.Mentor, person_id)
    if not row:
        raise HTTPException(404, "mentor not found")
    if payload.canonical_path and payload.canonical_path != f"/mentorship/{person_id}":
        raise HTTPException(422, "Canonical مشاور باید مسیر عمومی همین پروفایل باشد.")
    credential_fields = ("achievements", "experience", "medals", "education")
    credentials_changed = any(getattr(row, field, None) != getattr(payload, field, None) for field in credential_fields)
    was_verified = bool(row.credentials_verified)
    data = payload.model_dump(exclude={"mentor_tracks"})
    if was_verified and credentials_changed:
        data["credentials_verified"] = False
        data["credentials_verification_note"] = None
    for key, value in data.items():
        setattr(row, key, value)
    apply_credentials_verification(row, verified=bool(data["credentials_verified"]), admin=admin, was_verified=was_verified and not credentials_changed)
    assign_mentor_tracks(db, row, codes)
    db.commit()
    db.refresh(row)
    result = person_dict(row, include_focus_terms=True, include_admin_fields=True)
    if was_verified and credentials_changed:
        result["credentials_verification_reset"] = True
    return result


@app.delete("/admin/mentors/{person_id}")
def delete_mentor(person_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.Mentor, person_id)
    if not row:
        raise HTTPException(404, "mentor not found")
    db.delete(row)
    db.commit()
    return {"deleted": True}


@app.get("/admin/tutors")
def admin_tutors(db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    return [person_dict(person, include_focus_terms=True, include_admin_fields=True) for person in db.query(models.Tutor).order_by(models.Tutor.id.desc()).all()]


@app.post("/admin/tutors", status_code=201)
def create_tutor(payload: TutorInput, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    safe_image(payload.image_url)
    safe_external_url(payload.sample_lesson_url)
    if payload.canonical_path:
        raise HTTPException(422, "Canonical پروفایل مدرس پس از ایجاد شناسه قابل ثبت است.")
    row = models.Tutor(**payload.model_dump(exclude={"achievements", "mentor_track"}))
    apply_credentials_verification(row, verified=payload.credentials_verified, admin=admin)
    db.add(row)
    db.commit()
    db.refresh(row)
    return person_dict(row, include_focus_terms=True, include_admin_fields=True)


@app.put("/admin/tutors/{person_id}")
def update_tutor(person_id: int, payload: TutorInput, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    safe_image(payload.image_url)
    safe_external_url(payload.sample_lesson_url)
    row = db.get(models.Tutor, person_id)
    if not row:
        raise HTTPException(404, "tutor not found")
    if payload.canonical_path and payload.canonical_path != f"/tutoring/{person_id}":
        raise HTTPException(422, "Canonical مدرس باید مسیر عمومی همین پروفایل باشد.")
    credential_fields = ("experience", "medals", "education")
    credentials_changed = any(getattr(row, field, None) != getattr(payload, field, None) for field in credential_fields)
    was_verified = bool(row.credentials_verified)
    data = payload.model_dump(exclude={"achievements", "mentor_track"})
    if was_verified and credentials_changed:
        data["credentials_verified"] = False
        data["credentials_verification_note"] = None
    for key, value in data.items():
        setattr(row, key, value)
    apply_credentials_verification(row, verified=bool(data["credentials_verified"]), admin=admin, was_verified=was_verified and not credentials_changed)
    db.commit()
    db.refresh(row)
    result = person_dict(row, include_focus_terms=True, include_admin_fields=True)
    if was_verified and credentials_changed:
        result["credentials_verification_reset"] = True
    return result


@app.delete("/admin/tutors/{person_id}")
def delete_tutor(person_id: int, db: Session = Depends(get_db), _: dict = Depends(require_admin)):
    row = db.get(models.Tutor, person_id)
    if not row:
        raise HTTPException(404, "tutor not found")
    db.delete(row)
    db.commit()
    return {"deleted": True}
