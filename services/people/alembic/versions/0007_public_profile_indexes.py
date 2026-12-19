"""Add composite indexes for public mentor and tutor discovery.

Revision ID: people_0007_profile_idx
Revises: people_0006_seo_metadata
"""
from typing import Sequence, Union

from alembic import op

revision: str = "people_0007_profile_idx"
down_revision: Union[str, None] = "people_0006_seo_metadata"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, None] = None


INDEXES = (
    ("ix_mentors_public_field_id", "mentors", ("is_public", "status", "field", "id")),
    ("ix_tutors_public_field_id", "tutors", ("is_public", "status", "field", "id")),
)


def upgrade() -> None:
    for name, table, columns in INDEXES:
        op.create_index(name, table, list(columns), unique=False)


def downgrade() -> None:
    for name, table, _columns in reversed(INDEXES):
        op.drop_index(name, table_name=table)
