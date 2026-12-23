"""The five tables, as they were before sign-in.

Written out in full rather than read from backend/db.py, so it stays the same when db.py changes.
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

OPEN_STAGES = ("New", "Qualified", "Proposal", "Negotiation")
STAGES = (*OPEN_STAGES, "Won", "Lost")


def _one_of(column: str, values: tuple[str, ...]) -> sa.CheckConstraint:
    return sa.CheckConstraint(sa.column(column).in_(values), name=f"known_{column}")


def _table(name: str, *parts) -> None:
    op.create_table(
        name,
        sa.Column("id", sa.Integer, primary_key=True),
        *parts,
        sqlite_autoincrement=True,
    )


def upgrade() -> None:
    _table(
        "organizations",
        sa.Column("name", sa.String, nullable=False),
        sa.Column("website", sa.String),
        sa.Column("industry", sa.String),
        sa.Column("notes", sa.String),
        sa.Column("created_at", sa.DateTime, nullable=False),
    )
    _table(
        "contacts",
        sa.Column("name", sa.String, nullable=False),
        sa.Column("email", sa.String),
        sa.Column("phone", sa.String),
        sa.Column("job_title", sa.String),
        sa.Column("status", sa.String, nullable=False),
        sa.Column("organization_id", sa.Integer, sa.ForeignKey("organizations.id")),
        sa.Column("created_at", sa.DateTime, nullable=False),
        _one_of("status", ("Lead", "Qualified", "Customer")),
    )
    _table(
        "deals",
        sa.Column("name", sa.String, nullable=False),
        sa.Column("organization_id", sa.Integer, sa.ForeignKey("organizations.id")),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id")),
        sa.Column("stage", sa.String, nullable=False),
        sa.Column("value", sa.Integer, nullable=False),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("close_date", sa.Date, nullable=False),
        sa.Column("furthest_stage", sa.String, nullable=False),
        sa.Column("position", sa.Integer, nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
        _one_of("stage", STAGES),
        _one_of("furthest_stage", OPEN_STAGES),
        sa.CheckConstraint("value >= 0", name="value_not_negative"),
        sa.CheckConstraint("probability BETWEEN 0 AND 100", name="probability_in_range"),
    )
    _table(
        "activities",
        sa.Column("type", sa.String, nullable=False),
        sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id")),
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id")),
        sa.Column("description", sa.String, nullable=False),
        sa.Column("happened_at", sa.DateTime, nullable=False),
        sa.Column("follow_up_date", sa.Date),
        sa.Column("next_step", sa.String),
        sa.Column("done", sa.Boolean, nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
        _one_of("type", ("Note", "Call", "Email")),
        sa.CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name="about_one_thing"),
    )
    _table(
        "stage_changes",
        sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id"), nullable=False),
        sa.Column("from_stage", sa.String, nullable=False),
        sa.Column("to_stage", sa.String, nullable=False),
        sa.Column("changed_at", sa.DateTime, nullable=False),
        _one_of("from_stage", STAGES),
        _one_of("to_stage", STAGES),
    )
