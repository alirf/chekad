"""Add editor-configurable focal point for responsive media rendering.

Revision ID: content_0017_media_focal_point
Revises: content_0016_media_assets
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "content_0017_media_focal_point"
down_revision: Union[str, None] = "content_0016_media_assets"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("media_assets") as batch:
        batch.add_column(sa.Column("focal_x", sa.Float(), nullable=False, server_default="0.5"))
        batch.add_column(sa.Column("focal_y", sa.Float(), nullable=False, server_default="0.5"))


def downgrade() -> None:
    with op.batch_alter_table("media_assets") as batch:
        batch.drop_column("focal_y")
        batch.drop_column("focal_x")
