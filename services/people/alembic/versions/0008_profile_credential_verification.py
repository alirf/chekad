"""Add verification controls for public mentor and tutor credentials.

Revision ID: people_0008_credential_verification
Revises: people_0007_profile_idx
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "people_0008_credential_verification"
down_revision: Union[str, None] = "people_0007_profile_idx"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    for table in ("mentors", "tutors"):
        op.add_column(
            table,
            sa.Column("credentials_verified", sa.Boolean(), nullable=False, server_default=sa.false()),
        )
        op.add_column(table, sa.Column("credentials_verified_at", sa.DateTime(timezone=True), nullable=True))
        op.add_column(table, sa.Column("credentials_verified_by", sa.Integer(), nullable=True))
        op.add_column(table, sa.Column("credentials_verification_note", sa.Text(), nullable=True))


def downgrade() -> None:
    for table in ("tutors", "mentors"):
        op.drop_column(table, "credentials_verification_note")
        op.drop_column(table, "credentials_verified_by")
        op.drop_column(table, "credentials_verified_at")
        op.drop_column(table, "credentials_verified")
