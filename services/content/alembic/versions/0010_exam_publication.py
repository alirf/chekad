"""Add public exam taxonomy, editorial dates and exam metadata.

Revision ID: content_0010_exam_publication
Revises: content_0009_article_enrichment
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "content_0010_exam_publication"
down_revision: Union[str, None] = "content_0009_article_enrichment"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "exams",
        sa.Column("track", sa.String(length=20), nullable=False, server_default="olympiad"),
    )
    op.add_column("exams", sa.Column("exam_type", sa.String(length=80), nullable=True))
    op.add_column("exams", sa.Column("year", sa.Integer(), nullable=True))
    op.add_column("exams", sa.Column("session", sa.String(length=80), nullable=True))
    op.add_column("exams", sa.Column("published_at", sa.DateTime(timezone=True), nullable=True))
    with op.batch_alter_table("exams") as batch_op:
        batch_op.alter_column("field", existing_type=sa.String(length=20), type_=sa.String(length=32), existing_nullable=False)
        batch_op.create_check_constraint(
            "ck_exams_track_field_taxonomy",
            "(track = 'olympiad' AND field IN ('physics', 'computer')) OR "
            "(track = 'konkur' AND field IN ('humanities', 'mathematics', 'experimental_sciences'))",
        )
        batch_op.create_index(
            "ix_exams_status_track_field_published_at",
            ["status", "track", "field", "published_at"],
        )


def downgrade() -> None:
    bind = op.get_bind()
    non_legacy = bind.execute(sa.text(
        "SELECT COUNT(*) FROM exams WHERE track <> 'olympiad' "
        "OR field NOT IN ('physics', 'computer')"
    )).scalar_one()
    if non_legacy:
        raise RuntimeError("Cannot downgrade exam taxonomy while non-Olympiad exam records exist.")
    with op.batch_alter_table("exams") as batch_op:
        batch_op.drop_index("ix_exams_status_track_field_published_at")
        batch_op.drop_constraint("ck_exams_track_field_taxonomy", type_="check")
        batch_op.alter_column("field", existing_type=sa.String(length=32), type_=sa.String(length=20), existing_nullable=False)
        batch_op.drop_column("published_at")
        batch_op.drop_column("session")
        batch_op.drop_column("year")
        batch_op.drop_column("exam_type")
        batch_op.drop_column("track")
