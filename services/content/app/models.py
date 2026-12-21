from datetime import datetime, timezone

from sqlalchemy import Boolean, CheckConstraint, Column, DateTime, Float, ForeignKey, Index, Integer, JSON, String, Text, UniqueConstraint

from app.db import Base


def utcnow():
    return datetime.now(timezone.utc)


class SeoMetadataMixin:
    """Shared SEO metadata fields for Content Service records."""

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


class UrlRedirect(Base):
    __tablename__ = "url_redirects"

    id = Column(Integer, primary_key=True)
    source_path = Column(String(512), nullable=False, unique=True)
    target_path = Column(String(512), nullable=False)
    status_code = Column(Integer, nullable=False, default=301)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class SiteContent(Base):
    __tablename__ = "site_content"

    id = Column(Integer, primary_key=True)
    key = Column(String(100), unique=True, nullable=False, index=True)
    value = Column(Text, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class SitePage(SeoMetadataMixin, Base):
    __tablename__ = "site_pages"
    id = Column(Integer, primary_key=True)
    slug = Column(String(120), unique=True, nullable=False, index=True)
    title = Column(String(240), nullable=False)
    description = Column(Text, default="", nullable=False)
    content = Column(Text, default="", nullable=False)
    sections = Column(JSON, default=list, nullable=False)
    layout = Column(String(24), default="standard", nullable=False)
    image_url = Column(String(1000))
    image_alt = Column(String(250))
    status = Column(String(20), default="draft", nullable=False, index=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Article(SeoMetadataMixin, Base):
    __tablename__ = "articles"
    __table_args__ = (
        CheckConstraint(
            "(track IS NULL AND field IS NULL) OR "
            "(track = 'olympiad' AND field IN ('physics', 'computer')) OR "
            "(track = 'konkur' AND field IN ('humanities', 'mathematics', 'experimental_sciences'))",
            name="ck_articles_track_field_taxonomy",
        ),
        CheckConstraint(
            "author_verified = false OR "
            "(author_name IS NOT NULL AND length(trim(author_name)) > 0)",
            name="ck_articles_verified_author_name",
        ),
        Index("ix_articles_status_track_field_published_at", "status", "track", "field", "published_at"),
    )
    id = Column(Integer, primary_key=True)
    slug = Column(String(160), unique=True, nullable=False, index=True)
    title = Column(String(240), nullable=False)
    excerpt = Column(Text, default="", nullable=False)
    answer_summary = Column(Text, nullable=True)
    key_takeaways = Column(JSON, nullable=False, default=list, server_default="[]")
    body = Column(Text, default="", nullable=False)
    category = Column(String(80), default="عمومی", nullable=False, index=True)
    tags = Column(String(500), default="", nullable=False)
    track = Column(String(20), nullable=True)
    field = Column(String(32), nullable=True)
    author_name = Column(String(160), nullable=True)
    author_verified = Column(Boolean, nullable=False, default=False, server_default="false")
    reviewer_name = Column(String(160), nullable=True)
    reviewer_verified = Column(Boolean, nullable=False, default=False, server_default="false")
    content_owner = Column(String(160), nullable=True)
    sources = Column(JSON, nullable=False, default=list, server_default="[]")
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    cover_image_url = Column(String(1000))
    cover_image_alt = Column(String(250))
    status = Column(String(20), default="draft", nullable=False, index=True)
    published_at = Column(DateTime(timezone=True))
    content_updated_at = Column(DateTime(timezone=True), default=utcnow, nullable=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class ArticleRevision(Base):
    """Immutable snapshot of article editorial content before a meaningful edit."""

    __tablename__ = "article_revisions"
    __table_args__ = (Index("ix_article_revisions_article_created", "article_id", "created_at"),)

    id = Column(Integer, primary_key=True)
    article_id = Column(Integer, ForeignKey("articles.id", ondelete="CASCADE"), nullable=False, index=True)
    editor_id = Column(Integer, nullable=False)
    snapshot = Column(JSON, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class Exam(SeoMetadataMixin, Base):
    __tablename__ = "exams"
    __table_args__ = (
        CheckConstraint(
            "(track = 'olympiad' AND field IN ('physics', 'computer')) OR "
            "(track = 'konkur' AND field IN ('humanities', 'mathematics', 'experimental_sciences'))",
            name="ck_exams_track_field_taxonomy",
        ),
        Index("ix_exams_status_track_field_published_at", "status", "track", "field", "published_at"),
    )
    id = Column(Integer, primary_key=True)
    slug = Column(String(160), unique=True, nullable=False, index=True)
    title = Column(String(240), nullable=False)
    description = Column(Text, default="", nullable=False)
    track = Column(String(20), nullable=False, default="olympiad", server_default="olympiad", index=True)
    field = Column(String(32), nullable=False, index=True)
    exam_type = Column(String(80), nullable=True)
    stage = Column(String(80), default="", nullable=False)
    year = Column(Integer, nullable=True)
    session = Column(String(80), nullable=True)
    starts_at = Column(String(80), default="", nullable=False)
    duration_minutes = Column(Integer, default=0, nullable=False)
    registration_url = Column(String(1000))
    status = Column(String(20), default="draft", nullable=False, index=True)
    cover_image_url = Column(String(1000))
    cover_image_alt = Column(String(250))
    published_at = Column(DateTime(timezone=True), nullable=True)
    content_updated_at = Column(DateTime(timezone=True), default=utcnow, nullable=True)
    results_published = Column(Boolean, default=False, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)



class QuestionSubject(Base):
    """Data-driven subject/lesson taxonomy scoped to an educational track and field."""

    __tablename__ = "question_subjects"
    __table_args__ = (
        CheckConstraint(
            "(track = 'olympiad' AND field IN ('physics', 'computer')) OR "
            "(track = 'konkur' AND field IN ('humanities', 'mathematics', 'experimental_sciences'))",
            name="ck_question_subjects_track_field_taxonomy",
        ),
        UniqueConstraint("track", "field", "slug", name="uq_question_subject_track_field_slug"),
        Index("ix_question_subjects_scope_status_order", "track", "field", "status", "sort_order"),
    )
    id = Column(Integer, primary_key=True)
    track = Column(String(20), nullable=False)
    field = Column(String(32), nullable=False)
    slug = Column(String(100), nullable=False)
    title = Column(String(160), nullable=False)
    status = Column(String(16), nullable=False, default="active", server_default="active", index=True)
    sort_order = Column(Integer, nullable=False, default=0, server_default="0")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class QuestionTopic(Base):
    """A topic or nested subtopic that belongs to one subject."""

    __tablename__ = "question_topics"
    __table_args__ = (
        UniqueConstraint("subject_id", "slug", name="uq_question_topic_subject_slug"),
        Index("ix_question_topics_subject_status_order", "subject_id", "status", "sort_order"),
    )
    id = Column(Integer, primary_key=True)
    subject_id = Column(Integer, ForeignKey("question_subjects.id", ondelete="RESTRICT"), nullable=False, index=True)
    parent_topic_id = Column(
        Integer,
        ForeignKey(
            "question_topics.id",
            ondelete="RESTRICT",
            name="fk_question_topics_parent_topic_id_question_topics",
        ),
        nullable=True,
        index=True,
    )
    slug = Column(String(100), nullable=False)
    title = Column(String(160), nullable=False)
    status = Column(String(16), nullable=False, default="active", server_default="active", index=True)
    sort_order = Column(Integer, nullable=False, default=0, server_default="0")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class SampleQuestion(SeoMetadataMixin, Base):
    """Standalone editorial question bank; deliberately separate from ExamQuestion."""

    __tablename__ = "sample_questions"
    __table_args__ = (
        Index("ix_sample_questions_subject_topic", "subject_id", "topic_id"),
        Index("ix_sample_questions_public_order", "status", "permission_status", "track", "field", "updated_at", "id"),
    )
    id = Column(Integer, primary_key=True)
    slug = Column(String(160), unique=True, nullable=False)
    title = Column(String(240), nullable=False)
    prompt = Column(Text, nullable=False)
    track = Column(String(20), nullable=False)
    field = Column(String(32), nullable=False)
    subject_id = Column(
        Integer,
        ForeignKey(
            "question_subjects.id",
            ondelete="RESTRICT",
            name="fk_sample_questions_subject_id_question_subjects",
        ),
        nullable=True,
        index=True,
    )
    topic_id = Column(
        Integer,
        ForeignKey(
            "question_topics.id",
            ondelete="RESTRICT",
            name="fk_sample_questions_topic_id_question_topics",
        ),
        nullable=True,
        index=True,
    )
    topic = Column(String(160), nullable=False, default="")
    difficulty = Column(String(24), nullable=False, default="intermediate")
    question_type = Column(String(24), nullable=False, default="short_answer")
    options = Column(JSON, nullable=True)
    image_url = Column(String(1000), nullable=True)
    image_alt = Column(String(250), nullable=True)
    image_caption = Column(String(300), nullable=True)
    image_width = Column(Integer, nullable=True)
    image_height = Column(Integer, nullable=True)
    attachment_storage_key = Column(String(40), nullable=True)
    attachment_name = Column(String(255), nullable=True)
    attachment_size_bytes = Column(Integer, nullable=True)
    year = Column(Integer, nullable=True)
    stage = Column(String(80), nullable=True)
    source_owner = Column(String(200), nullable=False)
    source_reference = Column(String(1000), nullable=True)
    permission_status = Column(String(20), nullable=False, default="unknown")
    permission_note = Column(Text, nullable=True)
    solution_explanation = Column(Text, nullable=True)
    solution_status = Column(String(20), nullable=False, default="draft")
    status = Column(String(20), nullable=False, default="draft", index=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class QuestionSet(SeoMetadataMixin, Base):
    __tablename__ = "question_sets"
    __table_args__ = (
        Index("ix_question_sets_subject_topic", "subject_id", "topic_id"),
        Index("ix_question_sets_public_order", "status", "permission_status", "track", "field", "updated_at", "id"),
    )
    id = Column(Integer, primary_key=True)
    slug = Column(String(160), unique=True, nullable=False)
    title = Column(String(240), nullable=False)
    description = Column(Text, nullable=False, default="")
    track = Column(String(20), nullable=False)
    field = Column(String(32), nullable=False)
    subject_id = Column(
        Integer,
        ForeignKey(
            "question_subjects.id",
            ondelete="RESTRICT",
            name="fk_question_sets_subject_id_question_subjects",
        ),
        nullable=True,
        index=True,
    )
    topic_id = Column(
        Integer,
        ForeignKey(
            "question_topics.id",
            ondelete="RESTRICT",
            name="fk_question_sets_topic_id_question_topics",
        ),
        nullable=True,
        index=True,
    )
    topic = Column(String(160), nullable=True)
    difficulty = Column(String(24), nullable=True)
    permission_status = Column(String(20), nullable=False, default="unknown")
    permission_note = Column(Text, nullable=True)
    status = Column(String(20), nullable=False, default="draft", index=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class QuestionSetItem(Base):
    __tablename__ = "question_set_items"
    __table_args__ = (
        UniqueConstraint("question_set_id", "question_id", name="uq_question_set_item_question"),
        UniqueConstraint("question_set_id", "position", name="uq_question_set_item_position"),
    )
    id = Column(Integer, primary_key=True)
    question_set_id = Column(Integer, ForeignKey("question_sets.id", ondelete="CASCADE"), nullable=False, index=True)
    question_id = Column(Integer, ForeignKey("sample_questions.id", ondelete="RESTRICT"), nullable=False, index=True)
    position = Column(Integer, nullable=False, default=0)


class ResourceCategory(SeoMetadataMixin, Base):
    """Managed hierarchical category scoped to an educational track/field."""

    __tablename__ = "resource_categories"
    __table_args__ = (
        CheckConstraint(
            "(track_scope IS NULL AND field_scope IS NULL) OR "
            "(track_scope IN ('olympiad', 'konkur') AND field_scope IS NULL) OR "
            "(track_scope = 'olympiad' AND field_scope IN ('physics', 'computer')) OR "
            "(track_scope = 'konkur' AND field_scope IN ('humanities', 'mathematics', 'experimental_sciences'))",
            name="ck_resource_categories_scope",
        ),
        UniqueConstraint("parent_id", "track_scope", "field_scope", "slug", name="uq_resource_category_parent_scope_slug"),
        Index("ix_resource_categories_scope_order", "track_scope", "field_scope", "status", "sort_order"),
    )
    id = Column(Integer, primary_key=True)
    parent_id = Column(Integer, ForeignKey("resource_categories.id", ondelete="RESTRICT"), nullable=True, index=True)
    track_scope = Column(String(20), nullable=True)
    field_scope = Column(String(32), nullable=True)
    slug = Column(String(100), nullable=False)
    title = Column(String(160), nullable=False)
    description = Column(Text, nullable=False, default="")
    status = Column(String(16), nullable=False, default="active", server_default="active", index=True)
    sort_order = Column(Integer, nullable=False, default=0, server_default="0")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class ResourceTopic(Base):
    """Independent lesson/topic taxonomy for library resources."""

    __tablename__ = "resource_topics"
    __table_args__ = (
        CheckConstraint(
            "(track_scope IS NULL AND field_scope IS NULL) OR "
            "(track_scope IN ('olympiad', 'konkur') AND field_scope IS NULL) OR "
            "(track_scope = 'olympiad' AND field_scope IN ('physics', 'computer')) OR "
            "(track_scope = 'konkur' AND field_scope IN ('humanities', 'mathematics', 'experimental_sciences'))",
            name="ck_resource_topics_scope",
        ),
        Index("ix_resource_topics_scope_order", "track_scope", "field_scope", "status", "sort_order"),
    )
    id = Column(Integer, primary_key=True)
    parent_topic_id = Column(Integer, ForeignKey("resource_topics.id", ondelete="RESTRICT"), nullable=True, index=True)
    track_scope = Column(String(20), nullable=True)
    field_scope = Column(String(32), nullable=True)
    slug = Column(String(100), nullable=False)
    title = Column(String(160), nullable=False)
    description = Column(Text, nullable=False, default="")
    status = Column(String(16), nullable=False, default="active", server_default="active", index=True)
    sort_order = Column(Integer, nullable=False, default=0, server_default="0")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class LearningResource(SeoMetadataMixin, Base):
    """Book/PDF catalogue item. Public download is gated by explicit rights approval."""

    __tablename__ = "learning_resources"
    __table_args__ = (
        Index("ix_learning_resources_public_order", "status", "publication_permission_status", "access_level", "track", "field", "updated_at", "id"),
    )
    id = Column(Integer, primary_key=True)
    slug = Column(String(160), unique=True, nullable=False)
    title = Column(String(240), nullable=False)
    description = Column(Text, nullable=False, default="")
    track = Column(String(20), nullable=False)
    field = Column(String(32), nullable=False)
    topic = Column(String(160), nullable=True)
    category_id = Column(Integer, ForeignKey("resource_categories.id", ondelete="RESTRICT"), nullable=True, index=True)
    level = Column(String(40), nullable=True)
    audience = Column(String(80), nullable=True)
    round = Column(String(80), nullable=True)
    access_level = Column(String(16), nullable=False, default="public", server_default="public", index=True)
    source_reference = Column(String(1000), nullable=True)
    source_owner = Column(String(200), nullable=True)
    license_name = Column(String(160), nullable=True)
    resource_kind = Column(String(32), nullable=False, default="book", server_default="book")
    year = Column(Integer, nullable=True)
    stage = Column(String(80), nullable=True)
    exam_organization = Column(String(160), nullable=True)
    translator = Column(String(200), nullable=True)
    edition = Column(String(80), nullable=True)
    page_count = Column(Integer, nullable=True)
    cover_image_url = Column(String(1000), nullable=True)
    cover_image_alt = Column(String(250), nullable=True)
    resource_type = Column(String(12), nullable=False, default="book")
    author = Column(String(200), nullable=True)
    publisher = Column(String(200), nullable=True)
    publication_year = Column(Integer, nullable=True)
    isbn = Column(String(32), nullable=True)
    language = Column(String(40), nullable=True)
    publication_permission_status = Column(String(20), nullable=False, default="unknown")
    permission_reference = Column(String(1000), nullable=True)
    permission_note = Column(Text, nullable=True)
    pdf_storage_key = Column(String(64), nullable=True)
    status = Column(String(20), nullable=False, default="draft", index=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class LearningResourceCategory(Base):
    __tablename__ = "learning_resource_categories"
    __table_args__ = (Index("ix_learning_resource_categories_category_id", "category_id"),)
    resource_id = Column(Integer, ForeignKey("learning_resources.id", ondelete="CASCADE"), primary_key=True)
    category_id = Column(Integer, ForeignKey("resource_categories.id", ondelete="RESTRICT"), primary_key=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class LearningResourceTopic(Base):
    __tablename__ = "learning_resource_topics"
    __table_args__ = (Index("ix_learning_resource_topics_topic_id", "topic_id"),)
    resource_id = Column(Integer, ForeignKey("learning_resources.id", ondelete="CASCADE"), primary_key=True)
    topic_id = Column(Integer, ForeignKey("resource_topics.id", ondelete="RESTRICT"), primary_key=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class ResourceAttachment(Base):
    """Individually permission-gated file attached to a public library resource."""

    __tablename__ = "resource_attachments"
    __table_args__ = (
        Index("ix_resource_attachments_resource_status_order", "resource_id", "status", "sort_order"),
    )
    id = Column(Integer, primary_key=True)
    resource_id = Column(Integer, ForeignKey("learning_resources.id", ondelete="CASCADE"), nullable=False, index=True)
    storage_key = Column(String(64), nullable=False, unique=True)
    original_filename = Column(String(255), nullable=False)
    display_title = Column(String(240), nullable=False)
    description = Column(Text, nullable=False, default="")
    attachment_kind = Column(String(24), nullable=False, default="supplement", server_default="supplement")
    media_type = Column(String(80), nullable=False, default="application/pdf", server_default="application/pdf")
    pdf_title = Column(String(240), nullable=True)
    pdf_author = Column(String(200), nullable=True)
    pdf_subject = Column(String(320), nullable=True)
    pdf_keywords = Column(JSON, nullable=False, default=list, server_default="[]")
    pdf_language = Column(String(40), nullable=True)
    size_bytes = Column(Integer, nullable=False)
    sort_order = Column(Integer, nullable=False, default=0, server_default="0")
    status = Column(String(16), nullable=False, default="draft", server_default="draft", index=True)
    publication_permission_status = Column(String(20), nullable=False, default="unknown", server_default="unknown")
    permission_reference = Column(String(1000), nullable=True)
    permission_note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)



class MediaAsset(Base):
    """Sanitized, versioned raster image stored in the shared media volume."""

    __tablename__ = "media_assets"
    __table_args__ = (
        Index("ix_media_assets_status_created", "status", "created_at"),
    )

    id = Column(Integer, primary_key=True)
    storage_key = Column(String(64), nullable=False, unique=True)
    original_filename = Column(String(255), nullable=False)
    display_name = Column(String(240), nullable=False, default="", server_default="")
    mime_type = Column(String(80), nullable=False)
    size_bytes = Column(Integer, nullable=False)
    width = Column(Integer, nullable=False)
    height = Column(Integer, nullable=False)
    alt_text = Column(String(250), nullable=True)
    caption = Column(String(300), nullable=True)
    is_decorative = Column(Boolean, nullable=False, default=False, server_default="false")
    focal_x = Column(Float, nullable=False, default=0.5, server_default="0.5")
    focal_y = Column(Float, nullable=False, default=0.5, server_default="0.5")
    status = Column(String(16), nullable=False, default="draft", server_default="draft", index=True)
    uploaded_by_admin_id = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class MediaAssetVariant(Base):
    """Responsive WebP derivative; source image remains available separately."""

    __tablename__ = "media_asset_variants"
    __table_args__ = (
        UniqueConstraint("asset_id", "width", name="uq_media_asset_variant_width"),
        Index("ix_media_asset_variants_asset_width", "asset_id", "width"),
    )

    id = Column(Integer, primary_key=True)
    asset_id = Column(Integer, ForeignKey("media_assets.id", ondelete="CASCADE"), nullable=False, index=True)
    storage_key = Column(String(80), nullable=False, unique=True)
    mime_type = Column(String(80), nullable=False, default="image/webp", server_default="image/webp")
    size_bytes = Column(Integer, nullable=False)
    width = Column(Integer, nullable=False)
    height = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class MediaAssetReference(Base):
    """Polymorphic link from an image asset to content owned by any Chekad service."""

    __tablename__ = "media_asset_references"
    __table_args__ = (
        UniqueConstraint("owner_type", "owner_id", "purpose", "sort_order", name="uq_media_reference_owner_purpose_order"),
        Index("ix_media_asset_references_owner", "owner_type", "owner_id"),
        Index("ix_media_asset_references_asset_public", "asset_id", "is_public"),
    )

    id = Column(Integer, primary_key=True)
    asset_id = Column(Integer, ForeignKey("media_assets.id", ondelete="CASCADE"), nullable=False, index=True)
    owner_type = Column(String(32), nullable=False)
    owner_id = Column(String(80), nullable=False)
    purpose = Column(String(24), nullable=False)
    alt_text = Column(String(250), nullable=True)
    caption = Column(String(300), nullable=True)
    is_decorative = Column(Boolean, nullable=False, default=False, server_default="false")
    is_public = Column(Boolean, nullable=False, default=False, server_default="false")
    sort_order = Column(Integer, nullable=False, default=0, server_default="0")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class ExamRegistration(Base):
    __tablename__ = "exam_registrations"
    __table_args__ = (
        UniqueConstraint("exam_id", "student_auth_id", name="uq_exam_registration_student"),
    )

    id = Column(Integer, primary_key=True)
    exam_id = Column(Integer, ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True)
    student_auth_id = Column(Integer, nullable=False, index=True)
    status = Column(String(20), nullable=False, default="registered", index=True)
    registered_at = Column(DateTime(timezone=True), nullable=False)
    cancelled_at = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)



class ExamQuestion(Base):
    __tablename__ = "exam_questions"
    __table_args__ = (
        UniqueConstraint("exam_id", "position", name="uq_exam_questions_exam_position"),
    )

    id = Column(Integer, primary_key=True)
    exam_id = Column(Integer, ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True)
    position = Column(Integer, nullable=False, default=1)
    question_type = Column(String(24), nullable=False, default="single_choice")
    prompt = Column(Text, nullable=False)
    options = Column(JSON, nullable=True)
    correct_answer = Column(Text, nullable=True)
    points = Column(Integer, nullable=False, default=1)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class ExamAttempt(Base):
    __tablename__ = "exam_attempts"
    __table_args__ = (
        UniqueConstraint("exam_id", "student_auth_id", name="uq_exam_attempt_student"),
    )

    id = Column(Integer, primary_key=True)
    exam_id = Column(Integer, ForeignKey("exams.id", ondelete="CASCADE"), nullable=False, index=True)
    registration_id = Column(Integer, ForeignKey("exam_registrations.id", ondelete="RESTRICT"), nullable=False, index=True)
    student_auth_id = Column(Integer, nullable=False, index=True)
    status = Column(String(20), nullable=False, default="in_progress", index=True)
    started_at = Column(DateTime(timezone=True), nullable=False)
    deadline_at = Column(DateTime(timezone=True), nullable=False)
    submitted_at = Column(DateTime(timezone=True), nullable=True)
    max_score = Column(Integer, nullable=False, default=0)
    earned_score = Column(Integer, nullable=False, default=0)
    graded_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class ExamAnswer(Base):
    __tablename__ = "exam_answers"
    __table_args__ = (
        UniqueConstraint("attempt_id", "question_id", name="uq_exam_answer_attempt_question"),
    )

    id = Column(Integer, primary_key=True)
    attempt_id = Column(Integer, ForeignKey("exam_attempts.id", ondelete="CASCADE"), nullable=False, index=True)
    question_id = Column(Integer, ForeignKey("exam_questions.id", ondelete="CASCADE"), nullable=False, index=True)
    answer_text = Column(Text, nullable=False, default="")
    is_correct = Column(Boolean, nullable=True)
    earned_points = Column(Integer, nullable=True)
    grader_note = Column(Text, nullable=True)
    graded_by_admin_id = Column(Integer, nullable=True)
    graded_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
