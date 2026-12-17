"""Add managed permanent URL redirects.

Revision ID: content_0006_url_redirects
Revises: content_0005_online_exams
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "content_0006_url_redirects"
down_revision: Union[str, None] = "content_0005_online_exams"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "url_redirects",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("source_path", sa.String(length=512), nullable=False),
        sa.Column("target_path", sa.String(length=512), nullable=False),
        sa.Column("status_code", sa.Integer(), nullable=False, server_default="301"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("source_path", name="uq_url_redirects_source_path"),
    )


def downgrade() -> None:
    op.drop_table("url_redirects")
