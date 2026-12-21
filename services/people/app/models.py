from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Index, Integer, JSON, String, Table, Text
from sqlalchemy.orm import relationship

from app.db import Base


def utcnow():
    return datetime.now(timezone.utc)


class SeoMetadataMixin:
    """SEO fields shared with Content Service; updated_at tracks SEO edits."""

    seo_title = Column(String(240), nullable=True)
    seo_description = Column(String(320), nullable=True)
    canonical_path = Column(String(512), nullable=True)
    robots_index = Column(Boolean, nullable=False, default=False, server_default="false")
    robots_follow = Column(Boolean, nullable=False, default=True, server_default="true")
    og_title = Column(String(240), nullable=True)
    og_description = Column(String(320), nullable=True)
    og_image_url = Column(String(1000), nullable=True)
    og_image_alt = Column(String(250), nullable=True)
    focus_terms = Column(JSON, nullable=False, default=list, server_default="[]")


mentor_track_assignments = Table(
    "mentor_track_assignments",
    Base.metadata,
    Column("mentor_id", ForeignKey("mentors.id", ondelete="CASCADE"), primary_key=True),
    Column("track_code", ForeignKey("mentor_tracks.code", ondelete="CASCADE"), primary_key=True),
)


class MentorTrack(Base):
    __tablename__ = "mentor_tracks"

    code = Column(String(30), primary_key=True)
    label = Column(String(100), nullable=False)
    sort_order = Column(Integer, nullable=False, default=0)


class Mentor(SeoMetadataMixin, Base):
    __tablename__ = "mentors"
    __table_args__ = (Index("ix_mentors_public_field_id", "is_public", "status", "field", "id"),)
    id = Column(Integer, primary_key=True)
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    # Nullable for mentors whose advisory work is not tied to one academic subject.
    field = Column(String(20), nullable=True, index=True)
    # Legacy scalar kept for compatibility with existing clients and data.
    mentor_track = Column(String(30), nullable=True)
    tracks = relationship("MentorTrack", secondary=mentor_track_assignments, lazy="selectin")
    bio = Column(Text)
    achievements = Column(Text)
    image_url = Column(String(1000))
    image_alt = Column(String(250))
    specialties = Column(String(500))
    experience = Column(Text)
    medals = Column(Text)
    education = Column(String(300))
    capacity = Column(Integer, default=3, nullable=False)
    current_load = Column(Integer, default=0, nullable=False)
    status = Column(String(20), default="active", nullable=False)
    is_public = Column(Boolean, default=True, nullable=False)
    credentials_verified = Column(Boolean, nullable=False, default=False, server_default="false")
    credentials_verified_at = Column(DateTime(timezone=True), nullable=True)
    credentials_verified_by = Column(Integer, nullable=True)
    credentials_verification_note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Tutor(SeoMetadataMixin, Base):
    __tablename__ = "tutors"
    __table_args__ = (Index("ix_tutors_public_field_id", "is_public", "status", "field", "id"),)
    id = Column(Integer, primary_key=True)
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    field = Column(String(20), nullable=False, index=True)
    specialties = Column(String(500))
    experience = Column(Text)
    bio = Column(Text)
    image_url = Column(String(1000))
    image_alt = Column(String(250))
    medals = Column(Text)
    education = Column(String(300))
    teaching_topics = Column(Text)
    teaching_method = Column(Text)
    sample_lesson_title = Column(String(200))
    sample_lesson_url = Column(String(1000))
    capacity = Column(Integer, default=5, nullable=False)
    current_load = Column(Integer, default=0, nullable=False)
    status = Column(String(20), default="active", nullable=False)
    is_public = Column(Boolean, default=True, nullable=False)
    credentials_verified = Column(Boolean, nullable=False, default=False, server_default="false")
    credentials_verified_at = Column(DateTime(timezone=True), nullable=True)
    credentials_verified_by = Column(Integer, nullable=True)
    credentials_verification_note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
