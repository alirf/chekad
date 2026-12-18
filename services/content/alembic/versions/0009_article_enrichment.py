"""Enrich articles with taxonomy and approved author attribution.

Revision ID: content_0009_article_enrichment
Revises: content_0008_public_library
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "content_0009_article_enrichment"
down_revision: Union[str, None] = "content_0008_public_library"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("articles", sa.Column("track", sa.String(length=20), nullable=True))
    op.add_column("articles", sa.Column("field", sa.String(length=32), nullable=True))
    op.add_column("articles", sa.Column("author_name", sa.String(length=160), nullable=True))
    op.add_column(
        "articles",
        sa.Column("author_verified", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.execute(sa.text(
        "UPDATE articles SET published_at = updated_at "
        "WHERE status = 'published' AND published_at IS NULL"
    ))
    with op.batch_alter_table("articles") as batch_op:
        batch_op.create_check_constraint(
            "ck_articles_track_field_taxonomy",
            "(track IS NULL AND field IS NULL) OR "
            "(track = 'olympiad' AND field IN ('physics', 'computer')) OR "
            "(track = 'konkur' AND field IN ('humanities', 'mathematics', 'experimental_sciences'))",
        )
        batch_op.create_check_constraint(
            "ck_articles_verified_author_name",
            "author_verified = false OR "
            "(author_name IS NOT NULL AND length(trim(author_name)) > 0)",
        )
        batch_op.create_index(
            "ix_articles_status_track_field_published_at",
            ["status", "track", "field", "published_at"],
        )


def downgrade() -> None:
    with op.batch_alter_table("articles") as batch_op:
        batch_op.drop_index("ix_articles_status_track_field_published_at")
        batch_op.drop_constraint("ck_articles_verified_author_name", type_="check")
        batch_op.drop_constraint("ck_articles_track_field_taxonomy", type_="check")
        batch_op.drop_column("author_verified")
        batch_op.drop_column("author_name")
        batch_op.drop_column("field")
        batch_op.drop_column("track")
