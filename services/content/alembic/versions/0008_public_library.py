"""Add independent question-bank and rights-gated learning-resource tables.

Revision ID: content_0008_public_library
Revises: content_0007_seo_metadata
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "content_0008_public_library"
down_revision: Union[str, None] = "content_0007_seo_metadata"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _seo_columns():
    return [
        sa.Column("seo_title", sa.String(240), nullable=True),
        sa.Column("seo_description", sa.String(320), nullable=True),
        sa.Column("canonical_path", sa.String(512), nullable=True),
        sa.Column("robots_index", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("robots_follow", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("og_title", sa.String(240), nullable=True),
        sa.Column("og_description", sa.String(320), nullable=True),
        sa.Column("og_image_url", sa.String(1000), nullable=True),
        sa.Column("og_image_alt", sa.String(250), nullable=True),
        sa.Column("focus_terms", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
    ]


def upgrade() -> None:
    op.create_table(
        "sample_questions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(160), nullable=False, unique=True),
        sa.Column("title", sa.String(240), nullable=False),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("track", sa.String(20), nullable=False),
        sa.Column("field", sa.String(32), nullable=False),
        sa.Column("topic", sa.String(160), nullable=False),
        sa.Column("difficulty", sa.String(24), nullable=False, server_default="intermediate"),
        sa.Column("question_type", sa.String(24), nullable=False, server_default="short_answer"),
        sa.Column("year", sa.Integer(), nullable=True),
        sa.Column("stage", sa.String(80), nullable=True),
        sa.Column("source_owner", sa.String(200), nullable=False),
        sa.Column("source_reference", sa.String(1000), nullable=True),
        sa.Column("permission_status", sa.String(20), nullable=False, server_default="unknown"),
        sa.Column("permission_note", sa.Text(), nullable=True),
        sa.Column("solution_explanation", sa.Text(), nullable=True),
        sa.Column("solution_status", sa.String(20), nullable=False, server_default="draft"),
        sa.Column("status", sa.String(20), nullable=False, server_default="draft"),
        *_seo_columns(),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_sample_questions_status", "sample_questions", ["status"])

    op.create_table(
        "question_sets",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(160), nullable=False, unique=True),
        sa.Column("title", sa.String(240), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("track", sa.String(20), nullable=False),
        sa.Column("field", sa.String(32), nullable=False),
        sa.Column("topic", sa.String(160), nullable=True),
        sa.Column("permission_status", sa.String(20), nullable=False, server_default="unknown"),
        sa.Column("permission_note", sa.Text(), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="draft"),
        *_seo_columns(),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_question_sets_status", "question_sets", ["status"])

    op.create_table(
        "question_set_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("question_set_id", sa.Integer(), sa.ForeignKey("question_sets.id", ondelete="CASCADE"), nullable=False),
        sa.Column("question_id", sa.Integer(), sa.ForeignKey("sample_questions.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
        sa.UniqueConstraint("question_set_id", "question_id", name="uq_question_set_item_question"),
        sa.UniqueConstraint("question_set_id", "position", name="uq_question_set_item_position"),
    )
    op.create_index("ix_question_set_items_question_set_id", "question_set_items", ["question_set_id"])
    op.create_index("ix_question_set_items_question_id", "question_set_items", ["question_id"])

    op.create_table(
        "learning_resources",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(160), nullable=False, unique=True),
        sa.Column("title", sa.String(240), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("track", sa.String(20), nullable=False),
        sa.Column("field", sa.String(32), nullable=False),
        sa.Column("topic", sa.String(160), nullable=True),
        sa.Column("resource_type", sa.String(12), nullable=False, server_default="book"),
        sa.Column("author", sa.String(200), nullable=True),
        sa.Column("publisher", sa.String(200), nullable=True),
        sa.Column("publication_year", sa.Integer(), nullable=True),
        sa.Column("isbn", sa.String(32), nullable=True),
        sa.Column("language", sa.String(40), nullable=True),
        sa.Column("publication_permission_status", sa.String(20), nullable=False, server_default="unknown"),
        sa.Column("permission_reference", sa.String(1000), nullable=True),
        sa.Column("permission_note", sa.Text(), nullable=True),
        sa.Column("pdf_storage_key", sa.String(64), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="draft"),
        *_seo_columns(),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_learning_resources_status", "learning_resources", ["status"])


def downgrade() -> None:
    op.drop_index("ix_learning_resources_status", table_name="learning_resources")
    op.drop_table("learning_resources")
    op.drop_index("ix_question_set_items_question_id", table_name="question_set_items")
    op.drop_index("ix_question_set_items_question_set_id", table_name="question_set_items")
    op.drop_table("question_set_items")
    op.drop_index("ix_question_sets_status", table_name="question_sets")
    op.drop_table("question_sets")
    op.drop_index("ix_sample_questions_status", table_name="sample_questions")
    op.drop_table("sample_questions")
