"""Add shared SEO metadata to mentor and tutor profiles.

Revision ID: people_0006_seo_metadata
Revises: people_0005
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "people_0006_seo_metadata"
down_revision: Union[str, None] = "people_0005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _add_seo_columns(table_name: str) -> None:
    op.add_column(table_name, sa.Column("image_alt", sa.String(length=250), nullable=True))
    op.add_column(table_name, sa.Column("seo_title", sa.String(length=240), nullable=True))
    op.add_column(table_name, sa.Column("seo_description", sa.String(length=320), nullable=True))
    op.add_column(table_name, sa.Column("canonical_path", sa.String(length=512), nullable=True))
    op.add_column(table_name, sa.Column("robots_index", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column(table_name, sa.Column("robots_follow", sa.Boolean(), nullable=False, server_default=sa.true()))
    op.add_column(table_name, sa.Column("og_title", sa.String(length=240), nullable=True))
    op.add_column(table_name, sa.Column("og_description", sa.String(length=320), nullable=True))
    op.add_column(table_name, sa.Column("og_image_url", sa.String(length=1000), nullable=True))
    op.add_column(table_name, sa.Column("og_image_alt", sa.String(length=250), nullable=True))
    op.add_column(table_name, sa.Column("focus_terms", sa.JSON(), nullable=False, server_default=sa.text("'[]'")))


def upgrade() -> None:
    _add_seo_columns("mentors")
    _add_seo_columns("tutors")
    # Existing public tutor profile URLs were indexable; preserve that behavior.
    op.execute(sa.text("UPDATE tutors SET robots_index = TRUE WHERE status = 'active' AND is_public = TRUE"))


def downgrade() -> None:
    for table_name in ("tutors", "mentors"):
        for column_name in (
            "focus_terms", "og_image_alt", "og_image_url", "og_description", "og_title",
            "robots_follow", "robots_index", "canonical_path", "seo_description", "seo_title", "image_alt",
        ):
            op.drop_column(table_name, column_name)
