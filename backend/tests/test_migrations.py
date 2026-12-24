import time
from datetime import datetime

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.runtime.migration import MigrationContext
from sqlalchemy import select, text

from backend import migrate, settings
from backend.db import activities, metadata, open_database, organizations, stage_changes


@pytest.fixture
def engine(database):
    engine = open_database(settings.sqlite_url(database))
    yield engine
    engine.dispose()


def test_the_migrations_end_at_the_tables_in_db_py(engine):
    with engine.begin() as connection:
        assert migrate.bring_up_to_date(connection) is True
        assert compare_metadata(MigrationContext.configure(connection), metadata) == []


@pytest.fixture
def los_angeles(monkeypatch):
    """This computer's clock set to Los Angeles, where the old file's times were written."""
    if not hasattr(time, "tzset"):
        pytest.skip("Only Mac and Linux can change the process's time zone")
    monkeypatch.setenv("TZ", "America/Los_Angeles")
    time.tzset()
    yield
    monkeypatch.undo()
    time.tzset()


def test_a_file_from_before_migrations_is_kept_and_its_times_move_to_utc(engine, los_angeles):
    with engine.begin() as connection:
        # The tables as main made them, with no record of migrations.
        command.upgrade(migrate._config(connection), migrate.FIRST)
        connection.execute(text("DROP TABLE alembic_version"))
        connection.execute(
            text(
                "INSERT INTO organizations (name, created_at)"
                " VALUES ('Vantry Logistics', '2026-07-01 09:00:00.000000')"
            )
        )
    with engine.begin() as connection:
        assert migrate.bring_up_to_date(connection) is False
        row = connection.execute(select(organizations)).mappings().one()
    assert row["name"] == "Vantry Logistics"
    assert row["created_at"] == datetime(2026, 7, 1, 16, 0)  # Summer: seven hours behind UTC.
    assert row["created_by"] is None


def test_a_database_up_to_date_is_left_alone(engine):
    with engine.begin() as connection:
        migrate.bring_up_to_date(connection)
        migrate.fill(connection)
        before = connection.execute(select(activities.c.happened_at)).scalars().all()
    with engine.begin() as connection:
        assert migrate.bring_up_to_date(connection) is False
        assert connection.execute(select(activities.c.happened_at)).scalars().all() == before


def test_the_sample_data_is_added_by_nobody_and_kept_in_utc(engine, clock):
    clock("2026-12-18T18:00")  # 10:00 in Los Angeles.
    with engine.begin() as connection:
        migrate.bring_up_to_date(connection)
        migrate.fill(connection)
        rows = connection.execute(select(activities)).mappings().all()
    assert {row["created_by"] for row in rows} == {None}
    # Written for the team's working day in Los Angeles, so nothing is after 10:00 there.
    assert max(row["happened_at"] for row in rows) <= datetime(2026, 12, 18, 18, 0)


def test_stage_changes_from_before_0005_keep_no_values_to_undo_with(engine):
    with engine.begin() as connection:
        command.upgrade(migrate._config(connection), "0004")
        migrate.fill(connection)
        before = connection.execute(select(*stage_changes.c["id", "from_stage", "to_stage"])).all()
    with engine.begin() as connection:
        assert migrate.bring_up_to_date(connection) is False
        rows = connection.execute(select(stage_changes)).mappings().all()
    assert before
    assert [(row["id"], row["from_stage"], row["to_stage"]) for row in rows] == before
    kept = ("from_probability", "from_close_date", "from_furthest_stage", "from_position")
    assert {row[name] for row in rows for name in kept} == {None}
