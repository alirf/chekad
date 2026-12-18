"""Add shared SEO metadata to CMS pages, articles and exams.

Revision ID: content_0007_seo_metadata
Revises: content_0006_url_redirects
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "content_0007_seo_metadata"
down_revision: Union[str, None] = "content_0006_url_redirects"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _add_seo_columns(table_name: str, *, legacy_seo: bool = False) -> None:
    if not legacy_seo:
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
    op.add_column("site_pages", sa.Column("image_alt", sa.String(length=250), nullable=True))
    op.add_column("articles", sa.Column("cover_image_alt", sa.String(length=250), nullable=True))
    op.add_column("exams", sa.Column("cover_image_alt", sa.String(length=250), nullable=True))

    _add_seo_columns("site_pages", legacy_seo=True)
    _add_seo_columns("articles")
    _add_seo_columns("exams")

    # Preserve the indexability that existing public records had before this migration.
    op.execute(sa.text("UPDATE site_pages SET robots_index = TRUE WHERE status = 'published'"))
    op.execute(sa.text("UPDATE articles SET robots_index = TRUE WHERE status = 'published'"))
    op.execute(sa.text("UPDATE exams SET robots_index = TRUE WHERE status <> 'draft'"))


def downgrade() -> None:
    for table_name in ("exams", "articles", "site_pages"):
        for column_name in (
            "focus_terms", "og_image_alt", "og_image_url", "og_description", "og_title",
            "robots_follow", "robots_index", "canonical_path",
        ):
            op.drop_column(table_name, column_name)
    for table_name, column_name in (
        ("exams", "cover_image_alt"),
        ("articles", "cover_image_alt"),
        ("site_pages", "image_alt"),
    ):
        op.drop_column(table_name, column_name)
    for table_name in ("exams", "articles"):
        op.drop_column(table_name, "seo_description")
        op.drop_column(table_name, "seo_title")
