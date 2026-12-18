"""Add managed resource categories and archive metadata.

Revision ID: content_0012_resource_taxonomy
Revises: content_0011_question_taxonomy
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "content_0012_resource_taxonomy"
down_revision: Union[str, None] = "content_0011_question_taxonomy"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "resource_categories",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("parent_id", sa.Integer(), sa.ForeignKey("resource_categories.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("track_scope", sa.String(20), nullable=True),
        sa.Column("field_scope", sa.String(32), nullable=True),
        sa.Column("slug", sa.String(100), nullable=False),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("status", sa.String(16), nullable=False, server_default="active"),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("seo_title", sa.String(240), nullable=True),
        sa.Column("seo_description", sa.String(320), nullable=True),
        sa.Column("canonical_path", sa.String(512), nullable=True),
        sa.Column("robots_index", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("robots_follow", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("og_title", sa.String(240), nullable=True),
        sa.Column("og_description", sa.String(320), nullable=True),
        sa.Column("og_image_url", sa.String(1000), nullable=True),
        sa.Column("og_image_alt", sa.String(250), nullable=True),
        sa.Column("focus_terms", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint(
            "(track_scope IS NULL AND field_scope IS NULL) OR "
            "(track_scope IN ('olympiad', 'konkur') AND field_scope IS NULL) OR "
            "(track_scope = 'olympiad' AND field_scope IN ('physics', 'computer')) OR "
            "(track_scope = 'konkur' AND field_scope IN ('humanities', 'mathematics', 'experimental_sciences'))",
            name="ck_resource_categories_scope",
        ),
        sa.UniqueConstraint("parent_id", "track_scope", "field_scope", "slug", name="uq_resource_category_parent_scope_slug"),
    )
    op.create_index("ix_resource_categories_parent_id", "resource_categories", ["parent_id"])
    op.create_index("ix_resource_categories_status", "resource_categories", ["status"])
    op.create_index("ix_resource_categories_scope_order", "resource_categories", ["track_scope", "field_scope", "status", "sort_order"])

    with op.batch_alter_table("learning_resources") as batch:
        batch.add_column(sa.Column("category_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("resource_kind", sa.String(32), nullable=False, server_default="book"))
        batch.add_column(sa.Column("year", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("stage", sa.String(80), nullable=True))
        batch.add_column(sa.Column("exam_organization", sa.String(160), nullable=True))
        batch.add_column(sa.Column("translator", sa.String(200), nullable=True))
        batch.add_column(sa.Column("edition", sa.String(80), nullable=True))
        batch.add_column(sa.Column("page_count", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("cover_image_url", sa.String(1000), nullable=True))
        batch.add_column(sa.Column("cover_image_alt", sa.String(250), nullable=True))
        batch.create_foreign_key("fk_learning_resources_category_id_resource_categories", "resource_categories", ["category_id"], ["id"], ondelete="RESTRICT")
    op.create_index("ix_learning_resources_category_id", "learning_resources", ["category_id"])
    op.create_index("ix_learning_resources_scope_kind_year", "learning_resources", ["track", "field", "resource_kind", "year"])


def downgrade() -> None:
    op.drop_index("ix_learning_resources_scope_kind_year", table_name="learning_resources")
    op.drop_index("ix_learning_resources_category_id", table_name="learning_resources")
    with op.batch_alter_table("learning_resources") as batch:
        batch.drop_constraint("fk_learning_resources_category_id_resource_categories", type_="foreignkey")
        for column in ("cover_image_alt", "cover_image_url", "page_count", "edition", "translator", "exam_organization", "stage", "year", "resource_kind", "category_id"):
            batch.drop_column(column)
    op.drop_index("ix_resource_categories_scope_order", table_name="resource_categories")
    op.drop_index("ix_resource_categories_status", table_name="resource_categories")
    op.drop_index("ix_resource_categories_parent_id", table_name="resource_categories")
    op.drop_table("resource_categories")
