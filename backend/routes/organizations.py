from fastapi import APIRouter
from sqlalchemy import Connection, delete, update

from backend.auth import Author
from backend.db import Reading, Writing, contacts, deals, organizations
from backend.records import (
    RecordId,
    add,
    changed,
    find,
    list_contacts,
    list_deals,
    list_organizations,
    only,
)
from backend.schemas import NewOrganization, OrganizationChanges

router = APIRouter(prefix="/api/organizations")


def opened(connection: Connection, organization_id: int) -> dict:
    return {
        **only(list_organizations(connection, organizations.c.id == organization_id)),
        "contacts": list_contacts(connection, contacts.c.organization_id == organization_id),
        "deals": list_deals(connection, deals.c.organization_id == organization_id),
    }


@router.get("")
def list_all(connection: Reading):
    return list_organizations(connection)


@router.get("/{organization_id}")
def open_one(connection: Reading, organization_id: RecordId):
    return opened(connection, organization_id)


@router.post("", status_code=201)
def add_one(connection: Writing, by: Author, new: NewOrganization):
    return opened(connection, add(connection, organizations, new.model_dump(), by=by))


@router.patch("/{organization_id}")
def change(
    connection: Writing, by: Author, organization_id: RecordId, changes: OrganizationChanges
):
    find(connection, organizations, organization_id)
    if fields := changes.sent():
        connection.execute(
            update(organizations)
            .where(organizations.c.id == organization_id)
            .values({**fields, **changed(by)})
        )
    return opened(connection, organization_id)


@router.delete("/{organization_id}", status_code=204)
def remove(connection: Writing, organization_id: RecordId) -> None:
    find(connection, organizations, organization_id)
    for table in (contacts, deals):
        connection.execute(
            update(table)
            .where(table.c.organization_id == organization_id)
            .values(organization_id=None)
        )
    connection.execute(delete(organizations).where(organizations.c.id == organization_id))
