"""The tables, the engine, and one transaction for each request.

backend/migrations/ brings a database's tables up to date. These definitions are what the
migrations end at, and a test checks that the two match.
"""

import threading
from collections.abc import Iterator
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    create_engine,
)
from sqlalchemy.engine import URL

from backend import rules

metadata = MetaData()


def _table(name: str, *parts) -> Table:
    # Ids are never reused, so an old browser tab can't open the wrong record.
    return Table(
        name,
        metadata,
        Column("id", Integer, primary_key=True),
        *parts,
        sqlite_autoincrement=True,
    )


def _one_of(column: str, values: tuple[str, ...]) -> CheckConstraint:
    return CheckConstraint(Column(column, String).in_(values), name=f"known_{column}")


def _authors() -> tuple[Column, ...]:
    """Who added a record and who last changed it. An empty created_by is the sample data."""
    return (
        Column("created_by", ForeignKey("users.id")),
        Column("updated_at", DateTime),
        Column("updated_by", ForeignKey("users.id")),
    )


# Everyone who has signed in, so a record can show its author's name after they've gone.
users = Table(
    "users",
    metadata,
    Column("id", String, primary_key=True),  # The id Supabase gives the person.
    Column("email", String, nullable=False),
    Column("name", String, nullable=False),
)

organizations = _table(
    "organizations",
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", String),
    Column("created_at", DateTime, nullable=False),
    *_authors(),
)

contacts = _table(
    "contacts",
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("status", String, nullable=False),
    Column("organization_id", ForeignKey("organizations.id")),
    Column("created_at", DateTime, nullable=False),
    *_authors(),
    _one_of("status", rules.STATUSES),
)

deals = _table(
    "deals",
    Column("name", String, nullable=False),
    Column("organization_id", ForeignKey("organizations.id")),
    Column("contact_id", ForeignKey("contacts.id")),
    Column("stage", String, nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("furthest_stage", String, nullable=False),
    Column("position", Integer, nullable=False),
    Column("created_at", DateTime, nullable=False),
    *_authors(),
    _one_of("stage", rules.STAGES),
    _one_of("furthest_stage", rules.OPEN_STAGES),
    CheckConstraint("value >= 0", name="value_not_negative"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="probability_in_range"),
)

activities = _table(
    "activities",
    Column("type", String, nullable=False),
    Column("contact_id", ForeignKey("contacts.id")),
    Column("deal_id", ForeignKey("deals.id")),
    Column("description", String, nullable=False),
    Column("happened_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("next_step", String),
    Column("done", Boolean, nullable=False, default=False),
    Column("created_at", DateTime, nullable=False),
    *_authors(),
    _one_of("type", rules.ACTIVITY_TYPES),
    CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name="about_one_thing"),
)

stage_changes = _table(
    "stage_changes",
    Column("deal_id", ForeignKey("deals.id"), nullable=False),
    Column("from_stage", String, nullable=False),
    Column("to_stage", String, nullable=False),
    Column("changed_at", DateTime, nullable=False),
    # What the change replaced, so it can be undone. Empty on changes made before undo was.
    Column("from_probability", Integer),
    Column("from_close_date", Date),
    Column("from_furthest_stage", String),
    Column("from_position", Integer),  # The place in the old column, counted from the top.
    _one_of("from_stage", rules.STAGES),
    _one_of("to_stage", rules.STAGES),
    _one_of("from_furthest_stage", rules.OPEN_STAGES),
)


def open_database(url: URL) -> Engine:
    if url.get_backend_name() != "sqlite":
        # Supabase closes idle connections, so each one is checked before it's used.
        return create_engine(url, pool_pre_ping=True)
    Path(url.database or "").parent.mkdir(parents=True, exist_ok=True)
    # With autocommit off, creating tables is part of the transaction too.
    return create_engine(url, connect_args={"autocommit": False})


def _reading(request: Request) -> Iterator[Connection]:
    with request.app.state.engine.begin() as connection:
        yield connection


_one_writer = threading.Lock()


def _writing(request: Request) -> Iterator[Connection]:
    # Each change reads before it writes. One at a time, no change works from an old picture.
    with _one_writer, request.app.state.engine.begin() as connection:
        yield connection


# The scope matters: the change is saved before the answer goes out, so a screen that
# refreshes straight away sees it.
Reading = Annotated[Connection, Depends(_reading, scope="function")]
Writing = Annotated[Connection, Depends(_writing, scope="function")]
