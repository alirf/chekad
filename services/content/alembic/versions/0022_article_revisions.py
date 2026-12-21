"""Create immutable article revision snapshots.

Revision ID: content_0022_article_revisions
Revises: content_0021_article_evidence
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "content_0022_article_revisions"
down_revision: Union[str, None] = "content_0021_article_evidence"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "article_revisions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("article_id", sa.Integer(), sa.ForeignKey("articles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("editor_id", sa.Integer(), nullable=False),
        sa.Column("snapshot", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_article_revisions_article_id", "article_revisions", ["article_id"])
    op.create_index("ix_article_revisions_article_created", "article_revisions", ["article_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_article_revisions_article_created", table_name="article_revisions")
    op.drop_index("ix_article_revisions_article_id", table_name="article_revisions")
    op.drop_table("article_revisions")
