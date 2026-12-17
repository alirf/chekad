from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Table, Text
from sqlalchemy.orm import relationship

from app.db import Base


def utcnow():
    return datetime.now(timezone.utc)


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


class Mentor(Base):
    __tablename__ = "mentors"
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
    specialties = Column(String(500))
    experience = Column(Text)
    medals = Column(Text)
    education = Column(String(300))
    capacity = Column(Integer, default=3, nullable=False)
    current_load = Column(Integer, default=0, nullable=False)
    status = Column(String(20), default="active", nullable=False)
    is_public = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Tutor(Base):
    __tablename__ = "tutors"
    id = Column(Integer, primary_key=True)
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    field = Column(String(20), nullable=False, index=True)
    specialties = Column(String(500))
    experience = Column(Text)
    bio = Column(Text)
    image_url = Column(String(1000))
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
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
