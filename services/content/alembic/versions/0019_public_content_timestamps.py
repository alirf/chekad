"""Track meaningful public article and exam content changes separately from SEO edits.

Revision ID: content_0019_public_content_timestamps
Revises: content_0018_public_read_indexes
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "content_0019_public_content_timestamps"
down_revision: Union[str, None] = "content_0018_public_read_indexes"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    for table in ("articles", "exams"):
        op.add_column(
            table,
            sa.Column("content_updated_at", sa.DateTime(timezone=True), nullable=True),
        )
        # Historical content edits cannot be reconstructed independently from
        # SEO saves. Publication time is the only defensible baseline for pages
        # with a recorded publication timestamp; legacy rows without one remain
        # NULL until a meaningful editorial edit occurs.
        op.execute(sa.text(
            f"UPDATE {table} SET content_updated_at = published_at "
            "WHERE published_at IS NOT NULL"
        ))


def downgrade() -> None:
    for table in ("exams", "articles"):
        op.drop_column(table, "content_updated_at")
