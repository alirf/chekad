"""Add multiple independently permission-gated resource attachments.

Revision ID: content_0013_resource_attachments
Revises: content_0012_resource_taxonomy
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "content_0013_resource_attachments"
down_revision: Union[str, None] = "content_0012_resource_taxonomy"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "resource_attachments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("resource_id", sa.Integer(), sa.ForeignKey("learning_resources.id", ondelete="CASCADE"), nullable=False),
        sa.Column("storage_key", sa.String(64), nullable=False, unique=True),
        sa.Column("original_filename", sa.String(255), nullable=False),
        sa.Column("display_title", sa.String(240), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("attachment_kind", sa.String(24), nullable=False, server_default="supplement"),
        sa.Column("media_type", sa.String(80), nullable=False, server_default="application/pdf"),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("status", sa.String(16), nullable=False, server_default="draft"),
        sa.Column("publication_permission_status", sa.String(20), nullable=False, server_default="unknown"),
        sa.Column("permission_reference", sa.String(1000), nullable=True),
        sa.Column("permission_note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_resource_attachments_resource_id", "resource_attachments", ["resource_id"])
    op.create_index("ix_resource_attachments_status", "resource_attachments", ["status"])
    op.create_index("ix_resource_attachments_resource_status_order", "resource_attachments", ["resource_id", "status", "sort_order"])


def downgrade() -> None:
    op.drop_index("ix_resource_attachments_resource_status_order", table_name="resource_attachments")
    op.drop_index("ix_resource_attachments_status", table_name="resource_attachments")
    op.drop_index("ix_resource_attachments_resource_id", table_name="resource_attachments")
    op.drop_table("resource_attachments")
