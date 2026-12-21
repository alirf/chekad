"""Add optional structured answer fields to articles.

Revision ID: content_0020_article_answers
Revises: content_0019_public_dates
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "content_0020_article_answers"
down_revision: Union[str, None] = "content_0019_public_dates"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "articles",
        sa.Column("answer_summary", sa.Text(), nullable=True),
    )
    op.add_column(
        "articles",
        sa.Column("key_takeaways", sa.JSON(), nullable=False, server_default="[]"),
    )


def downgrade() -> None:
    op.drop_column("articles", "key_takeaways")
    op.drop_column("articles", "answer_summary")
