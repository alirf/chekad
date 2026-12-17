"""Add structured teaching details to public tutor profiles."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "people_0005"
down_revision: Union[str, None] = "people_0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("tutors") as batch_op:
        batch_op.add_column(sa.Column("teaching_topics", sa.Text(), nullable=True))
        batch_op.add_column(sa.Column("teaching_method", sa.Text(), nullable=True))
        batch_op.add_column(sa.Column("sample_lesson_title", sa.String(length=200), nullable=True))
        batch_op.add_column(sa.Column("sample_lesson_url", sa.String(length=1000), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("tutors") as batch_op:
        batch_op.drop_column("sample_lesson_url")
        batch_op.drop_column("sample_lesson_title")
        batch_op.drop_column("teaching_method")
        batch_op.drop_column("teaching_topics")
