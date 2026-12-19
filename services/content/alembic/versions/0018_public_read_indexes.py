"""Add composite indexes for the high-traffic public content listings.

Revision ID: content_0018_public_read_indexes
Revises: content_0017_media_focal_point
"""
from typing import Sequence, Union

from alembic import op

revision: str = "content_0018_public_read_indexes"
down_revision: Union[str, None] = "content_0017_media_focal_point"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


INDEXES = (
    ("ix_sample_questions_public_order", "sample_questions", ("status", "permission_status", "track", "field", "updated_at", "id")),
    ("ix_question_sets_public_order", "question_sets", ("status", "permission_status", "track", "field", "updated_at", "id")),
    ("ix_learning_resources_public_order", "learning_resources", ("status", "publication_permission_status", "access_level", "track", "field", "updated_at", "id")),
)


def upgrade() -> None:
    for name, table, columns in INDEXES:
        op.create_index(name, table, list(columns), unique=False)


def downgrade() -> None:
    for name, table, _columns in reversed(INDEXES):
        op.drop_index(name, table_name=table)
