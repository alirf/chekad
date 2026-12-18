"""Extend public question bank with subject taxonomy, options and media.

Revision ID: content_0011_question_taxonomy
Revises: content_0010_exam_publication
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "content_0011_question_taxonomy"
down_revision: Union[str, None] = "content_0010_exam_publication"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "question_subjects",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("track", sa.String(20), nullable=False),
        sa.Column("field", sa.String(32), nullable=False),
        sa.Column("slug", sa.String(100), nullable=False),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("status", sa.String(16), nullable=False, server_default="active"),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint(
            "(track = 'olympiad' AND field IN ('physics', 'computer')) OR "
            "(track = 'konkur' AND field IN ('humanities', 'mathematics', 'experimental_sciences'))",
            name="ck_question_subjects_track_field_taxonomy",
        ),
        sa.UniqueConstraint("track", "field", "slug", name="uq_question_subject_track_field_slug"),
    )
    op.create_index("ix_question_subjects_status", "question_subjects", ["status"])
    op.create_index(
        "ix_question_subjects_scope_status_order",
        "question_subjects",
        ["track", "field", "status", "sort_order"],
    )

    op.create_table(
        "question_topics",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("subject_id", sa.Integer(), sa.ForeignKey("question_subjects.id", ondelete="RESTRICT"), nullable=False),
        sa.Column(
            "parent_topic_id",
            sa.Integer(),
            sa.ForeignKey(
                "question_topics.id",
                ondelete="RESTRICT",
                name="fk_question_topics_parent_topic_id_question_topics",
            ),
            nullable=True,
        ),
        sa.Column("slug", sa.String(100), nullable=False),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("status", sa.String(16), nullable=False, server_default="active"),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("subject_id", "slug", name="uq_question_topic_subject_slug"),
    )
    op.create_index("ix_question_topics_subject_id", "question_topics", ["subject_id"])
    op.create_index("ix_question_topics_parent_topic_id", "question_topics", ["parent_topic_id"])
    op.create_index("ix_question_topics_status", "question_topics", ["status"])
    op.create_index(
        "ix_question_topics_subject_status_order",
        "question_topics",
        ["subject_id", "status", "sort_order"],
    )

    with op.batch_alter_table("sample_questions") as batch:
        batch.add_column(sa.Column("subject_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("topic_id", sa.Integer(), nullable=True))
        batch.create_foreign_key(
            "fk_sample_questions_subject_id_question_subjects",
            "question_subjects",
            ["subject_id"],
            ["id"],
            ondelete="RESTRICT",
        )
        batch.create_foreign_key(
            "fk_sample_questions_topic_id_question_topics",
            "question_topics",
            ["topic_id"],
            ["id"],
            ondelete="RESTRICT",
        )
        batch.add_column(sa.Column("options", sa.JSON(), nullable=True))
        batch.add_column(sa.Column("image_url", sa.String(1000), nullable=True))
        batch.add_column(sa.Column("image_alt", sa.String(250), nullable=True))
        batch.add_column(sa.Column("image_caption", sa.String(300), nullable=True))
        batch.add_column(sa.Column("image_width", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("image_height", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("attachment_storage_key", sa.String(40), nullable=True))
        batch.add_column(sa.Column("attachment_name", sa.String(255), nullable=True))
        batch.add_column(sa.Column("attachment_size_bytes", sa.Integer(), nullable=True))
    op.create_index("ix_sample_questions_subject_id", "sample_questions", ["subject_id"])
    op.create_index("ix_sample_questions_topic_id", "sample_questions", ["topic_id"])
    op.create_index("ix_sample_questions_subject_topic", "sample_questions", ["subject_id", "topic_id"])

    with op.batch_alter_table("question_sets") as batch:
        batch.add_column(sa.Column("subject_id", sa.Integer(), nullable=True))
        batch.add_column(sa.Column("topic_id", sa.Integer(), nullable=True))
        batch.create_foreign_key(
            "fk_question_sets_subject_id_question_subjects",
            "question_subjects",
            ["subject_id"],
            ["id"],
            ondelete="RESTRICT",
        )
        batch.create_foreign_key(
            "fk_question_sets_topic_id_question_topics",
            "question_topics",
            ["topic_id"],
            ["id"],
            ondelete="RESTRICT",
        )
        batch.add_column(sa.Column("difficulty", sa.String(24), nullable=True))
    op.create_index("ix_question_sets_subject_id", "question_sets", ["subject_id"])
    op.create_index("ix_question_sets_topic_id", "question_sets", ["topic_id"])
    op.create_index("ix_question_sets_subject_topic", "question_sets", ["subject_id", "topic_id"])


def downgrade() -> None:
    op.drop_index("ix_question_sets_subject_topic", table_name="question_sets")
    op.drop_index("ix_question_sets_topic_id", table_name="question_sets")
    op.drop_index("ix_question_sets_subject_id", table_name="question_sets")
    with op.batch_alter_table("question_sets") as batch:
        batch.drop_constraint("fk_question_sets_topic_id_question_topics", type_="foreignkey")
        batch.drop_constraint("fk_question_sets_subject_id_question_subjects", type_="foreignkey")
        batch.drop_column("difficulty")
        batch.drop_column("topic_id")
        batch.drop_column("subject_id")

    op.drop_index("ix_sample_questions_subject_topic", table_name="sample_questions")
    op.drop_index("ix_sample_questions_topic_id", table_name="sample_questions")
    op.drop_index("ix_sample_questions_subject_id", table_name="sample_questions")
    with op.batch_alter_table("sample_questions") as batch:
        batch.drop_constraint("fk_sample_questions_topic_id_question_topics", type_="foreignkey")
        batch.drop_constraint("fk_sample_questions_subject_id_question_subjects", type_="foreignkey")
        batch.drop_column("attachment_size_bytes")
        batch.drop_column("attachment_name")
        batch.drop_column("attachment_storage_key")
        batch.drop_column("image_height")
        batch.drop_column("image_width")
        batch.drop_column("image_caption")
        batch.drop_column("image_alt")
        batch.drop_column("image_url")
        batch.drop_column("options")
        batch.drop_column("topic_id")
        batch.drop_column("subject_id")

    op.drop_index("ix_question_topics_subject_status_order", table_name="question_topics")
    op.drop_index("ix_question_topics_status", table_name="question_topics")
    op.drop_index("ix_question_topics_parent_topic_id", table_name="question_topics")
    op.drop_index("ix_question_topics_subject_id", table_name="question_topics")
    op.drop_table("question_topics")
    op.drop_index("ix_question_subjects_scope_status_order", table_name="question_subjects")
    op.drop_index("ix_question_subjects_status", table_name="question_subjects")
    op.drop_table("question_subjects")
