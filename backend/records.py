"""The queries the routes share: the lists with their counts, and looking up links."""

from typing import Annotated, Any

from fastapi import HTTPException, Path
from sqlalchemy import Connection, Table, func, insert, select

from backend import settings
from backend.db import activities, contacts, deals, organizations
from backend.rules import OPEN_STAGES, Refused
from backend.schemas import LARGEST_ID

RecordId = Annotated[int, Path(ge=1, le=LARGEST_ID)]


def _count(table: Table, *where):
    return select(func.count()).select_from(table).where(*where).scalar_subquery()


def _rows(connection: Connection, query) -> list[dict[str, Any]]:
    return [dict(row) for row in connection.execute(query).mappings()]


def list_organizations(connection: Connection, *where) -> list[dict]:
    theirs = deals.c.organization_id == organizations.c.id
    still_open = deals.c.stage.in_(OPEN_STAGES)
    query = select(
        *organizations.c["id", "name", "website", "industry", "notes"],
        _count(contacts, contacts.c.organization_id == organizations.c.id).label("contact_count"),
        _count(deals, theirs).label("deal_count"),
        _count(deals, theirs, still_open).label("open_deal_count"),
        select(func.coalesce(func.sum(deals.c.value), 0))
        .where(theirs, still_open)
        .scalar_subquery()
        .label("open_value"),
    )
    return _rows(connection, query.where(*where).order_by(organizations.c.id))


def list_contacts(connection: Connection, *where) -> list[dict]:
    query = select(
        *contacts.c["id", "name", "email", "phone", "job_title", "status", "organization_id"],
        organizations.c.name.label("organization_name"),
        _count(activities, activities.c.contact_id == contacts.c.id).label("activity_count"),
        _count(deals, deals.c.contact_id == contacts.c.id).label("deal_count"),
    ).select_from(contacts.outerjoin(organizations))
    return _rows(connection, query.where(*where).order_by(contacts.c.id))


def list_deals(connection: Connection, *where) -> list[dict]:
    query = select(
        *deals.c["id", "name", "organization_id"],
        organizations.c.name.label("organization_name"),
        deals.c.contact_id,
        contacts.c.name.label("contact_name"),
        *deals.c["stage", "value", "probability", "close_date", "position", "created_at"],
        _count(activities, activities.c.deal_id == deals.c.id).label("activity_count"),
    ).select_from(
        deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
            contacts, deals.c.contact_id == contacts.c.id
        )
    )
    found = _rows(connection, query.where(*where).order_by(deals.c.position, deals.c.id))
    return [{**deal, "created_at": to_minute(deal["created_at"])} for deal in found]


def to_minute(moment) -> str:
    return moment.strftime("%Y-%m-%dT%H:%M")


def find(connection: Connection, table: Table, record_id: int) -> dict:
    row = connection.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise HTTPException(404, "This record no longer exists")
    return dict(row)


def only(found: list[dict]) -> dict:
    if not found:
        raise HTTPException(404, "This record no longer exists")
    return found[0]


def add(connection: Connection, table: Table, fields: dict) -> int:
    fields = {"created_at": settings.now(), **fields}
    query = insert(table).values(fields).returning(table.c.id)
    return connection.execute(query).scalar_one()


def check_link(connection: Connection, table: Table, field: str, record_id: int | None) -> None:
    """Refuses a link to a record that has since been deleted."""
    if record_id is None:
        return
    if connection.scalar(select(table.c.id).where(table.c.id == record_id)) is None:
        kind = field.removesuffix("_id")
        raise Refused(**{field: f"This {kind} no longer exists"})


def link_organization(connection: Connection, fields: dict) -> None:
    """Swaps new_organization_name for the id of an organization added with that name."""
    name = fields.pop("new_organization_name", None)
    if name:
        fields["organization_id"] = add(connection, organizations, {"name": name})
    check_link(connection, organizations, "organization_id", fields.get("organization_id"))
