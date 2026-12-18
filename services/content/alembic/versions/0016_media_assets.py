"""Add centrally managed media assets and responsive image variants.

Revision ID: content_0016_media_assets
Revises: content_0015_resource_source_owner
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "content_0016_media_assets"
down_revision: Union[str, None] = "content_0015_resource_source_owner"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "media_assets",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("storage_key", sa.String(64), nullable=False, unique=True),
        sa.Column("original_filename", sa.String(255), nullable=False),
        sa.Column("display_name", sa.String(240), nullable=False, server_default=""),
        sa.Column("mime_type", sa.String(80), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("width", sa.Integer(), nullable=False),
        sa.Column("height", sa.Integer(), nullable=False),
        sa.Column("alt_text", sa.String(250), nullable=True),
        sa.Column("caption", sa.String(300), nullable=True),
        sa.Column("is_decorative", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("status", sa.String(16), nullable=False, server_default="draft"),
        sa.Column("uploaded_by_admin_id", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_media_assets_status", "media_assets", ["status"])
    op.create_index("ix_media_assets_status_created", "media_assets", ["status", "created_at"])

    op.create_table(
        "media_asset_variants",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("asset_id", sa.Integer(), sa.ForeignKey("media_assets.id", ondelete="CASCADE"), nullable=False),
        sa.Column("storage_key", sa.String(80), nullable=False, unique=True),
        sa.Column("mime_type", sa.String(80), nullable=False, server_default="image/webp"),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("width", sa.Integer(), nullable=False),
        sa.Column("height", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("asset_id", "width", name="uq_media_asset_variant_width"),
    )
    op.create_index("ix_media_asset_variants_asset_id", "media_asset_variants", ["asset_id"])
    op.create_index("ix_media_asset_variants_asset_width", "media_asset_variants", ["asset_id", "width"])

    op.create_table(
        "media_asset_references",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("asset_id", sa.Integer(), sa.ForeignKey("media_assets.id", ondelete="CASCADE"), nullable=False),
        sa.Column("owner_type", sa.String(32), nullable=False),
        sa.Column("owner_id", sa.String(80), nullable=False),
        sa.Column("purpose", sa.String(24), nullable=False),
        sa.Column("alt_text", sa.String(250), nullable=True),
        sa.Column("caption", sa.String(300), nullable=True),
        sa.Column("is_decorative", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_public", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("owner_type", "owner_id", "purpose", "sort_order", name="uq_media_reference_owner_purpose_order"),
    )
    op.create_index("ix_media_asset_references_asset_id", "media_asset_references", ["asset_id"])
    op.create_index("ix_media_asset_references_owner", "media_asset_references", ["owner_type", "owner_id"])
    op.create_index("ix_media_asset_references_asset_public", "media_asset_references", ["asset_id", "is_public"])


def downgrade() -> None:
    op.drop_index("ix_media_asset_references_asset_public", table_name="media_asset_references")
    op.drop_index("ix_media_asset_references_owner", table_name="media_asset_references")
    op.drop_index("ix_media_asset_references_asset_id", table_name="media_asset_references")
    op.drop_table("media_asset_references")
    op.drop_index("ix_media_asset_variants_asset_width", table_name="media_asset_variants")
    op.drop_index("ix_media_asset_variants_asset_id", table_name="media_asset_variants")
    op.drop_table("media_asset_variants")
    op.drop_index("ix_media_assets_status_created", table_name="media_assets")
    op.drop_index("ix_media_assets_status", table_name="media_assets")
    op.drop_table("media_assets")
