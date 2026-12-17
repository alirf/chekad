"""Normalize mentor advisory tracks and support multiple tracks per mentor."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "people_0004"
down_revision: Union[str, None] = "people_0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TRACKS = (
    ("entrance_exam", "مشاوره کنکور", 1),
    ("physics_olympiad", "المپیاد فیزیک", 2),
    ("computer_olympiad", "المپیاد کامپیوتر", 3),
)


def upgrade() -> None:
    op.create_table(
        "mentor_tracks",
        sa.Column("code", sa.String(length=30), primary_key=True),
        sa.Column("label", sa.String(length=100), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
    )
    op.create_table(
        "mentor_track_assignments",
        sa.Column("mentor_id", sa.Integer(), sa.ForeignKey("mentors.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("track_code", sa.String(length=30), sa.ForeignKey("mentor_tracks.code", ondelete="CASCADE"), primary_key=True),
    )

    tracks_table = sa.table(
        "mentor_tracks",
        sa.column("code", sa.String()),
        sa.column("label", sa.String()),
        sa.column("sort_order", sa.Integer()),
    )
    op.bulk_insert(
        tracks_table,
        [
            {"code": code, "label": label, "sort_order": sort_order}
            for code, label, sort_order in TRACKS
        ],
    )

    # Preserve every existing scalar classification without guessing new ones.
    bind = op.get_bind()
    mentors = sa.table(
        "mentors",
        sa.column("id", sa.Integer()),
        sa.column("mentor_track", sa.String(length=30)),
    )
    assignments = sa.table(
        "mentor_track_assignments",
        sa.column("mentor_id", sa.Integer()),
        sa.column("track_code", sa.String(length=30)),
    )
    allowed = {code for code, _label, _order in TRACKS}
    legacy_rows = bind.execute(sa.select(mentors.c.id, mentors.c.mentor_track)).all()
    for mentor_id, legacy_track in legacy_rows:
        if legacy_track in allowed:
            bind.execute(
                sa.insert(assignments).values(mentor_id=mentor_id, track_code=legacy_track)
            )

    # An academic subject is no longer mandatory for every advisory profile.
    with op.batch_alter_table("mentors") as batch_op:
        batch_op.alter_column(
            "field",
            existing_type=sa.String(length=20),
            nullable=True,
        )


def downgrade() -> None:
    bind = op.get_bind()
    null_fields = bind.execute(
        sa.text("SELECT COUNT(*) FROM mentors WHERE field IS NULL")
    ).scalar_one()
    if null_fields:
        raise RuntimeError(
            "Cannot downgrade mentor tracks: mentors without an academic field exist. "
            "Assign a field to those mentors before downgrading."
        )

    with op.batch_alter_table("mentors") as batch_op:
        batch_op.alter_column(
            "field",
            existing_type=sa.String(length=20),
            nullable=False,
        )
    op.drop_table("mentor_track_assignments")
    op.drop_table("mentor_tracks")
