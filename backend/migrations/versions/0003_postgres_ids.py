"""Moves Postgres's id counters past the sample data's ids.

The first start on an empty Postgres database filled it with sample rows that came with their
own ids, which left each table's counter at 1, so adding a row failed on an id already taken.
SQLite takes the next id from the rows themselves, so there's nothing to do there.
"""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

TABLES = ("organizations", "contacts", "deals", "stage_changes", "activities")


def upgrade() -> None:
    connection = op.get_bind()
    if connection.dialect.name != "postgresql":
        return
    for name in TABLES:
        table = sa.table(name, sa.column("id", sa.Integer))
        counter = sa.func.pg_get_serial_sequence(name, "id")
        after_highest = sa.select(sa.func.coalesce(sa.func.max(table.c.id), 0) + 1)
        connection.execute(
            sa.select(sa.func.setval(counter, after_highest.scalar_subquery(), False))
        )


def downgrade() -> None:
    """Nothing to undo: a counter past the highest id is right before this migration too."""
