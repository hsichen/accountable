"""Sign-in: the people, who added and changed each record, and every time kept in UTC.

Before this, times were kept in the computer's local time. Only an existing SQLite file can hold
such times, so on Postgres there's nothing to move.
"""

from datetime import UTC, datetime

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

RECORDS = ("organizations", "contacts", "deals", "activities")
TIMES = {
    "organizations": ("created_at",),
    "contacts": ("created_at",),
    "deals": ("created_at",),
    "activities": ("happened_at", "created_at"),
    "stage_changes": ("changed_at",),
}


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.String, primary_key=True),
        sa.Column("email", sa.String, nullable=False),
        sa.Column("name", sa.String, nullable=False),
    )
    for table in RECORDS:
        with op.batch_alter_table(table) as batch:
            batch.add_column(sa.Column("created_by", sa.String))
            batch.add_column(sa.Column("updated_at", sa.DateTime))
            batch.add_column(sa.Column("updated_by", sa.String))
            batch.create_foreign_key(f"{table}_created_by", "users", ["created_by"], ["id"])
            batch.create_foreign_key(f"{table}_updated_by", "users", ["updated_by"], ["id"])
    if op.get_bind().dialect.name == "sqlite":
        _local_times_to_utc()


def _to_utc(moment: datetime) -> datetime:
    # A time with no zone is read as this computer's local time, at that date's offset.
    return moment.astimezone(UTC).replace(tzinfo=None)


def _local_times_to_utc() -> None:
    connection = op.get_bind()
    for name, columns in TIMES.items():
        table = sa.table(name, sa.column("id"), *(sa.column(c, sa.DateTime) for c in columns))
        rows = connection.execute(sa.select(table)).mappings().all()
        for row in rows:
            moved = {column: _to_utc(row[column]) for column in columns}
            connection.execute(sa.update(table).where(table.c.id == row["id"]).values(moved))
