"""Add article review and source attribution metadata.

Revision ID: content_0021_article_evidence
Revises: content_0020_article_answers
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "content_0021_article_evidence"
down_revision: Union[str, None] = "content_0020_article_answers"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("articles", sa.Column("reviewer_name", sa.String(length=160), nullable=True))
    op.add_column("articles", sa.Column("reviewer_verified", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("articles", sa.Column("content_owner", sa.String(length=160), nullable=True))
    op.add_column("articles", sa.Column("sources", sa.JSON(), nullable=False, server_default="[]"))
    op.add_column("articles", sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("articles", "reviewed_at")
    op.drop_column("articles", "sources")
    op.drop_column("articles", "content_owner")
    op.drop_column("articles", "reviewer_verified")
    op.drop_column("articles", "reviewer_name")
