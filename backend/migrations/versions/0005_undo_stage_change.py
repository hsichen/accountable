"""Each stage change keeps what it replaced, so the newest one can be undone.

The changes already there keep empty values, so they can't be undone. stage_changes already has
row-level security from 0004.
"""

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

OPEN_STAGES = ("New", "Qualified", "Proposal", "Negotiation")


def upgrade() -> None:
    with op.batch_alter_table("stage_changes") as batch:
        batch.add_column(sa.Column("from_probability", sa.Integer))
        batch.add_column(sa.Column("from_close_date", sa.Date))
        batch.add_column(sa.Column("from_furthest_stage", sa.String))
        batch.add_column(sa.Column("from_position", sa.Integer))
        batch.create_check_constraint(
            "known_from_furthest_stage", sa.column("from_furthest_stage").in_(OPEN_STAGES)
        )
