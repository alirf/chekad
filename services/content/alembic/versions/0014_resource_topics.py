"""Add resource topics, multi-category links, audience/access and PDF metadata.

Revision ID: content_0014_resource_topics
Revises: content_0013_resource_attachments
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "content_0014_resource_topics"
down_revision: Union[str, None] = "content_0013_resource_attachments"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("learning_resources") as batch:
        batch.add_column(sa.Column("level", sa.String(40), nullable=True))
        batch.add_column(sa.Column("audience", sa.String(80), nullable=True))
        batch.add_column(sa.Column("round", sa.String(80), nullable=True))
        batch.add_column(sa.Column("access_level", sa.String(16), nullable=False, server_default="public"))
        batch.add_column(sa.Column("source_reference", sa.String(1000), nullable=True))
        batch.add_column(sa.Column("license_name", sa.String(160), nullable=True))
    op.create_index("ix_learning_resources_access_level", "learning_resources", ["access_level"])

    op.create_table(
        "resource_topics",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("parent_topic_id", sa.Integer(), sa.ForeignKey("resource_topics.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("track_scope", sa.String(20), nullable=True),
        sa.Column("field_scope", sa.String(32), nullable=True),
        sa.Column("slug", sa.String(100), nullable=False),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("status", sa.String(16), nullable=False, server_default="active"),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint(
            "(track_scope IS NULL AND field_scope IS NULL) OR "
            "(track_scope IN ('olympiad', 'konkur') AND field_scope IS NULL) OR "
            "(track_scope = 'olympiad' AND field_scope IN ('physics', 'computer')) OR "
            "(track_scope = 'konkur' AND field_scope IN ('humanities', 'mathematics', 'experimental_sciences'))",
            name="ck_resource_topics_scope",
        ),
    )
    op.create_index("ix_resource_topics_parent_topic_id", "resource_topics", ["parent_topic_id"])
    op.create_index("ix_resource_topics_status", "resource_topics", ["status"])
    op.create_index("ix_resource_topics_scope_order", "resource_topics", ["track_scope", "field_scope", "status", "sort_order"])

    op.create_table(
        "learning_resource_categories",
        sa.Column("resource_id", sa.Integer(), sa.ForeignKey("learning_resources.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("category_id", sa.Integer(), sa.ForeignKey("resource_categories.id", ondelete="RESTRICT"), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_learning_resource_categories_category_id", "learning_resource_categories", ["category_id"])
    op.execute(
        "INSERT INTO learning_resource_categories (resource_id, category_id) "
        "SELECT id, category_id FROM learning_resources WHERE category_id IS NOT NULL"
    )

    op.create_table(
        "learning_resource_topics",
        sa.Column("resource_id", sa.Integer(), sa.ForeignKey("learning_resources.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("topic_id", sa.Integer(), sa.ForeignKey("resource_topics.id", ondelete="RESTRICT"), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_learning_resource_topics_topic_id", "learning_resource_topics", ["topic_id"])

    with op.batch_alter_table("resource_attachments") as batch:
        batch.add_column(sa.Column("pdf_title", sa.String(240), nullable=True))
        batch.add_column(sa.Column("pdf_author", sa.String(200), nullable=True))
        batch.add_column(sa.Column("pdf_subject", sa.String(320), nullable=True))
        batch.add_column(sa.Column("pdf_keywords", sa.JSON(), nullable=False, server_default="[]"))
        batch.add_column(sa.Column("pdf_language", sa.String(40), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("resource_attachments") as batch:
        for column in ("pdf_language", "pdf_keywords", "pdf_subject", "pdf_author", "pdf_title"):
            batch.drop_column(column)
    op.drop_index("ix_learning_resource_topics_topic_id", table_name="learning_resource_topics")
    op.drop_table("learning_resource_topics")
    op.drop_index("ix_learning_resource_categories_category_id", table_name="learning_resource_categories")
    op.drop_table("learning_resource_categories")
    op.drop_index("ix_resource_topics_scope_order", table_name="resource_topics")
    op.drop_index("ix_resource_topics_status", table_name="resource_topics")
    op.drop_index("ix_resource_topics_parent_topic_id", table_name="resource_topics")
    op.drop_table("resource_topics")
    op.drop_index("ix_learning_resources_access_level", table_name="learning_resources")
    with op.batch_alter_table("learning_resources") as batch:
        for column in ("license_name", "source_reference", "access_level", "round", "audience", "level"):
            batch.drop_column(column)
