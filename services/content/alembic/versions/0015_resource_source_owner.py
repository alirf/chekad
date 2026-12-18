"""Add resource source owner field.

Revision ID: content_0015_resource_source_owner
Revises: content_0014_resource_topics
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "content_0015_resource_source_owner"
down_revision: Union[str, None] = "content_0014_resource_topics"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("learning_resources") as batch:
        batch.add_column(sa.Column("source_owner", sa.String(200), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("learning_resources") as batch:
        batch.drop_column("source_owner")
