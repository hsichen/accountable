"""Turns on row-level security for every table, on Postgres only, with no policies.

Supabase's Data API serves the tables in the `public` schema to anyone holding the publishable
key, which every browser gets from /api/config. With row-level security on and no policies, the
Data API's roles can't read or change a row. The server connects as the tables' owner, which
row-level security doesn't bind, so the app works as before. SQLite has no Data API and no
row-level security, so there's nothing to do there.
"""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def _tables(connection: sa.Connection) -> list[str]:
    """Every table in the schema the app's tables are in, alembic_version included."""
    query = sa.text("SELECT tablename FROM pg_tables WHERE schemaname = current_schema()")
    return list(connection.execute(query).scalars())


def _set(enabled: bool) -> None:
    connection = op.get_bind()
    if connection.dialect.name != "postgresql":
        return
    quote = connection.dialect.identifier_preparer.quote
    how = "ENABLE" if enabled else "DISABLE"
    for name in _tables(connection):
        connection.execute(sa.text(f"ALTER TABLE {quote(name)} {how} ROW LEVEL SECURITY"))


def upgrade() -> None:
    _set(True)


def downgrade() -> None:
    _set(False)
