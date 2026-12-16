"""Add an explicit advisory track to mentor profiles."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "people_0003"
down_revision: Union[str, None] = "people_0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("mentors", sa.Column("mentor_track", sa.String(length=30), nullable=True))


def downgrade() -> None:
    op.drop_column("mentors", "mentor_track")
