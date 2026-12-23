"""The tables on a real Postgres, set up the way Supabase's is, which SQLite can't stand in for.

Runs when ACCOUNTABLE_TEST_POSTGRES names a throwaway Postgres on this computer, as a
superuser: CI starts one, and docs/STATUS.md says how to start one here. It must be a Postgres
you can lose. Its database, which must be named accountable_test, has its `public` schema erased
first, and the server's roles anon, authenticated and accountable_app are made or changed.

Without the setting it's skipped, unless CI is set, as GitHub Actions sets it, where it fails.
That includes a computer with CI set in its shell.
"""

import os
from collections.abc import Iterator

import pytest
from alembic.autogenerate import compare_metadata
from alembic.runtime.migration import MigrationContext
from sqlalchemy import (
    Connection,
    Engine,
    create_engine,
    func,
    insert,
    make_url,
    select,
    table,
    text,
)
from sqlalchemy.engine import URL
from sqlalchemy.exc import ProgrammingError

from backend import migrate, settings
from backend.db import deals, metadata, open_database, organizations

ADDRESS = os.environ.get("ACCOUNTABLE_TEST_POSTGRES", "")
# Skipped on this computer without one, but never in CI, where a skip would hide a lost check.
pytestmark = pytest.mark.skipif(
    not ADDRESS and not os.environ.get("CI"), reason="ACCOUNTABLE_TEST_POSTGRES isn't set"
)

# The roles a Supabase project has. The app owns the tables, as the postgres role does there,
# and the Data API's roles are granted every new table and id counter, as Supabase's are.
APP = "accountable_app"
DATA_API = ("anon", "authenticated")
# A name no one gives a database they mean to keep, so a real one can't be named by mistake.
DATABASE = "accountable_test"
LOCAL_HOSTS = ("localhost", "127.0.0.1")


def _address() -> URL:
    if not ADDRESS:
        pytest.fail("CI must set ACCOUNTABLE_TEST_POSTGRES, as .github/workflows/ci.yml does")
    url = make_url(ADDRESS).set(drivername="postgresql+psycopg")
    # The schema is erased, so a real database must never be named here by mistake.
    if url.host not in LOCAL_HOSTS:
        pytest.fail(f"ACCOUNTABLE_TEST_POSTGRES must be on this computer, not {url.host}")
    # A host in the query string would win over the one checked above.
    if overrides := {"host", "hostaddr", "service"} & set(url.query):
        pytest.fail(f"ACCOUNTABLE_TEST_POSTGRES can't give {', '.join(sorted(overrides))}")
    if url.database != DATABASE:
        pytest.fail(f"ACCOUNTABLE_TEST_POSTGRES must name the database {DATABASE}")
    return url


def _set_up_like_supabase(superuser: Connection) -> None:
    for role in (APP, *DATA_API):
        exists = superuser.execute(text("SELECT 1 FROM pg_roles WHERE rolname = :r"), {"r": role})
        if exists.first() is None:
            superuser.execute(text(f"CREATE ROLE {role}"))
    superuser.execute(text(f"ALTER ROLE {APP} LOGIN PASSWORD '{APP}'"))
    superuser.execute(text(f"GRANT {', '.join(DATA_API)} TO {APP}"))
    superuser.execute(text("DROP SCHEMA IF EXISTS public CASCADE"))
    superuser.execute(text(f"CREATE SCHEMA public AUTHORIZATION {APP}"))
    superuser.execute(text(f"GRANT USAGE ON SCHEMA public TO {', '.join(DATA_API)}"))
    for kind in ("TABLES", "SEQUENCES"):
        superuser.execute(
            text(
                f"ALTER DEFAULT PRIVILEGES FOR ROLE {APP} IN SCHEMA public"
                f" GRANT ALL ON {kind} TO {', '.join(DATA_API)}"
            )
        )


@pytest.fixture(scope="module")
def engine() -> Iterator[Engine]:
    """A new database, started the way the app starts on a new Supabase project."""
    superuser = create_engine(_address())
    with superuser.begin() as connection:
        _set_up_like_supabase(connection)
    superuser.dispose()
    engine = open_database(_address().set(username=APP, password=APP))
    migrate.prepare(engine)
    yield engine
    engine.dispose()


def _as(engine: Engine, role: str, statement) -> list:
    """What a statement gives when run as one of the Data API's roles. Nothing is kept."""
    with engine.connect() as connection:
        connection.execute(text(f"SET ROLE {role}"))
        try:
            return list(connection.execute(statement))
        finally:
            connection.rollback()


def _count(table) -> object:
    return select(func.count()).select_from(table)


def test_a_new_database_is_filled_and_matches_db_py(engine):
    with engine.connect() as connection:
        assert connection.execute(_count(deals)).scalar() > 0
        assert compare_metadata(MigrationContext.configure(connection), metadata) == []


def test_a_row_can_be_added_after_the_sample_data(engine):
    # The sample rows bring their own ids, which don't move Postgres's id counters.
    with engine.begin() as connection:
        row = {"name": "Halvorsen Freight", "created_at": settings.now()}
        added = connection.execute(insert(organizations).values(row).returning(organizations.c.id))
        assert added.scalar() > 0


def test_every_table_has_row_level_security(engine):
    # A table added by a later migration without it fails here.
    with engine.connect() as connection:
        query = "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity"
        assert connection.execute(text(query)).scalars().all() == []


@pytest.mark.parametrize("role", DATA_API)
def test_the_data_api_reads_no_row(engine, role):
    for name in (*metadata.tables, "alembic_version"):
        assert _as(engine, role, _count(table(name))) == [(0,)], name


@pytest.mark.parametrize("role", DATA_API)
def test_the_data_api_adds_no_row(engine, role):
    row = {"name": "Not allowed", "created_at": settings.now()}
    with pytest.raises(ProgrammingError, match="row-level security"):
        _as(engine, role, insert(organizations).values(row))


def test_a_second_start_changes_nothing(engine):
    with engine.connect() as connection:
        before = connection.execute(_count(deals)).scalar()
    migrate.prepare(engine)
    with engine.begin() as connection:
        assert migrate.bring_up_to_date(connection) is False
        assert connection.execute(_count(deals)).scalar() == before
