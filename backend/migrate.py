"""Brings a database's tables up to date, and fills it with the sample data."""

from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from sqlalchemy import Connection, Engine, Integer, delete, func, insert, inspect, select

from backend import settings
from backend.db import metadata
from backend.sample_data import sample_data

FIRST = "0001"

# The made-up team works in this zone, so their calls and notes are in office hours.
SAMPLE_ZONE = ZoneInfo("America/Los_Angeles")


def _config(connection: Connection) -> Config:
    # Configured here rather than in alembic.ini, so there's one place that says where things are.
    config = Config()
    config.set_main_option("script_location", str(Path(__file__).parent / "migrations"))
    config.attributes["connection"] = connection
    return config


def bring_up_to_date(connection: Connection) -> bool:
    """Runs every migration not yet run. True when the database had no tables before."""
    config = _config(connection)
    at = MigrationContext.configure(connection).get_current_revision()
    had_tables = inspect(connection).has_table("organizations")
    if at is None and had_tables:
        # Made before there were migrations, so its tables are the first migration's.
        command.stamp(config, FIRST)
    command.upgrade(config, "head")
    return not had_tables


def create_current(connection: Connection) -> None:
    """Makes today's tables straight from backend/db.py, marked as up to date. For tests."""
    metadata.create_all(connection)
    command.stamp(_config(connection), "head")


def _in_utc(row: dict) -> dict:
    return {
        name: settings.from_zone(value, SAMPLE_ZONE) if isinstance(value, datetime) else value
        for name, value in row.items()
    }


def fill(connection: Connection) -> None:
    """Replaces everything with the sample data, written for the team's zone and kept in UTC."""
    for table in reversed(metadata.sorted_tables):
        connection.execute(delete(table))
    day = settings.in_zone(settings.now(), SAMPLE_ZONE).date()
    for name, rows in sample_data(day).items():
        connection.execute(insert(metadata.tables[name]), [_in_utc(row) for row in rows])
    advance_ids(connection)


def advance_ids(connection: Connection) -> None:
    """Moves Postgres's id counters past the highest id, so the next row gets an unused one.

    The sample data gives every row its own id, and on Postgres that doesn't move the counter
    the next row's id comes from. SQLite takes the next id from the rows themselves.
    """
    if connection.dialect.name != "postgresql":
        return
    for table in metadata.sorted_tables:
        column = table.c.get("id")
        if column is None or not isinstance(column.type, Integer):
            continue
        counter = func.pg_get_serial_sequence(table.name, "id")
        after_highest = select(func.coalesce(func.max(column), 0) + 1).scalar_subquery()
        # False: the counter hands out after_highest itself next, rather than one past it.
        connection.execute(select(func.setval(counter, after_highest, False)))


def prepare(engine: Engine) -> None:
    """Run as the app starts. Only a new database is filled. One that's been emptied stays empty."""
    with engine.begin() as connection:
        if bring_up_to_date(connection):
            fill(connection)
