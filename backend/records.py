"""The queries the routes share: the lists with their counts, and looking up links."""

from datetime import datetime
from typing import Annotated, Any

from fastapi import HTTPException, Path
from sqlalchemy import Connection, Table, func, insert, select

from backend import settings
from backend.auth import Person
from backend.db import activities, contacts, deals, organizations, users
from backend.rules import OPEN_STAGES, Refused
from backend.schemas import LARGEST_ID

RecordId = Annotated[int, Path(ge=1, le=LARGEST_ID)]


def _count(table: Table, *where):
    return select(func.count()).select_from(table).where(*where).scalar_subquery()


def _rows(connection: Connection, query) -> list[dict[str, Any]]:
    return [_shown(dict(row)) for row in connection.execute(query).mappings()]


def _shown(row: dict) -> dict:
    """Times go out as the viewer's local minute."""
    for field in ("created_at", "updated_at"):
        if field in row:
            row[field] = to_minute(row[field])
    return row


def _with_authors(table: Table, joined):
    """The record's own table joined to who added it and who last changed it."""
    added_by, changed_by = users.alias(), users.alias()
    columns = (
        table.c.created_at,
        added_by.c.name.label("created_by_name"),
        table.c.updated_at,
        changed_by.c.name.label("updated_by_name"),
    )
    joined = joined.outerjoin(added_by, table.c.created_by == added_by.c.id).outerjoin(
        changed_by, table.c.updated_by == changed_by.c.id
    )
    return columns, joined


def list_organizations(connection: Connection, *where) -> list[dict]:
    theirs = deals.c.organization_id == organizations.c.id
    still_open = deals.c.stage.in_(OPEN_STAGES)
    authors, joined = _with_authors(organizations, organizations)
    query = select(
        *organizations.c["id", "name", "website", "industry", "notes"],
        *authors,
        _count(contacts, contacts.c.organization_id == organizations.c.id).label("contact_count"),
        _count(deals, theirs).label("deal_count"),
        _count(deals, theirs, still_open).label("open_deal_count"),
        select(func.coalesce(func.sum(deals.c.value), 0))
        .where(theirs, still_open)
        .scalar_subquery()
        .label("open_value"),
    ).select_from(joined)
    return _rows(connection, query.where(*where).order_by(organizations.c.id))


def list_contacts(connection: Connection, *where) -> list[dict]:
    authors, joined = _with_authors(contacts, contacts.outerjoin(organizations))
    query = select(
        *contacts.c["id", "name", "email", "phone", "job_title", "status", "organization_id"],
        organizations.c.name.label("organization_name"),
        _count(activities, activities.c.contact_id == contacts.c.id).label("activity_count"),
        _count(deals, deals.c.contact_id == contacts.c.id).label("deal_count"),
        *authors,
    ).select_from(joined)
    return _rows(connection, query.where(*where).order_by(contacts.c.id))


def list_deals(connection: Connection, *where) -> list[dict]:
    authors, joined = _with_authors(
        deals,
        deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
            contacts, deals.c.contact_id == contacts.c.id
        ),
    )
    query = select(
        *deals.c["id", "name", "organization_id"],
        organizations.c.name.label("organization_name"),
        deals.c.contact_id,
        contacts.c.name.label("contact_name"),
        *deals.c["stage", "value", "probability", "close_date", "position"],
        _count(activities, activities.c.deal_id == deals.c.id).label("activity_count"),
        *authors,
    ).select_from(joined)
    return _rows(connection, query.where(*where).order_by(deals.c.position, deals.c.id))


def to_minute(moment):
    """A stored UTC time as the viewer's local minute, such as 2026-12-18T10:45."""
    if moment is None:
        return None
    return settings.to_viewer(moment).strftime("%Y-%m-%dT%H:%M")


def find(connection: Connection, table: Table, record_id: int) -> dict:
    row = connection.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise HTTPException(404, "This record no longer exists")
    return dict(row)


def only(found: list[dict]) -> dict:
    if not found:
        raise HTTPException(404, "This record no longer exists")
    return found[0]


def add(connection: Connection, table: Table, fields: dict, *, by: Person) -> int:
    fields = {**fields, "created_at": settings.now(), "created_by": by.id}
    query = insert(table).values(fields).returning(table.c.id)
    return connection.execute(query).scalar_one()


def changed(by: Person, at: datetime | None = None) -> dict:
    """The fields that say a record was just changed, and by whom. Now unless `at` is given."""
    return {"updated_at": at or settings.now(), "updated_by": by.id}


def check_link(connection: Connection, table: Table, field: str, record_id: int | None) -> None:
    """Refuses a link to a record that has since been deleted."""
    if record_id is None:
        return
    if connection.scalar(select(table.c.id).where(table.c.id == record_id)) is None:
        kind = field.removesuffix("_id")
        raise Refused(**{field: f"This {kind} no longer exists"})


def link_organization(connection: Connection, fields: dict, *, by: Person) -> None:
    """Swaps new_organization_name for the id of an organization added with that name."""
    name = fields.pop("new_organization_name", None)
    if name:
        fields["organization_id"] = add(connection, organizations, {"name": name}, by=by)
    check_link(connection, organizations, "organization_id", fields.get("organization_id"))
