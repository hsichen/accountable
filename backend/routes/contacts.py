from fastapi import APIRouter
from sqlalchemy import Connection, delete, update

from backend.auth import Author
from backend.db import Reading, Writing, activities, contacts, deals
from backend.records import (
    RecordId,
    add,
    changed,
    find,
    link_organization,
    list_contacts,
    list_deals,
    only,
)
from backend.schemas import ContactChanges, NewContact
from backend.timeline import timeline

router = APIRouter(prefix="/api/contacts")


def opened(connection: Connection, contact_id: int) -> dict:
    return {
        **only(list_contacts(connection, contacts.c.id == contact_id)),
        "deals": list_deals(connection, deals.c.contact_id == contact_id),
        "timeline": timeline(connection, contact_id=contact_id),
    }


@router.get("")
def list_all(connection: Reading):
    return list_contacts(connection)


@router.get("/{contact_id}")
def open_one(connection: Reading, contact_id: RecordId):
    return opened(connection, contact_id)


@router.post("", status_code=201)
def add_one(connection: Writing, by: Author, new: NewContact):
    fields = new.model_dump()
    link_organization(connection, fields, by=by)
    return opened(connection, add(connection, contacts, fields, by=by))


@router.patch("/{contact_id}")
def change(connection: Writing, by: Author, contact_id: RecordId, changes: ContactChanges):
    find(connection, contacts, contact_id)
    fields = changes.sent()
    link_organization(connection, fields, by=by)
    if fields:
        connection.execute(
            update(contacts).where(contacts.c.id == contact_id).values({**fields, **changed(by)})
        )
    return opened(connection, contact_id)


@router.delete("/{contact_id}", status_code=204)
def remove(connection: Writing, contact_id: RecordId) -> None:
    find(connection, contacts, contact_id)
    connection.execute(delete(activities).where(activities.c.contact_id == contact_id))
    connection.execute(
        update(deals).where(deals.c.contact_id == contact_id).values(contact_id=None)
    )
    connection.execute(delete(contacts).where(contacts.c.id == contact_id))
