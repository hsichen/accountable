from fastapi import APIRouter
from sqlalchemy import Connection, delete, update

from backend.auth import Author
from backend.db import Writing, activities, contacts, deals
from backend.records import RecordId, add, changed, check_link, find
from backend.rules import Refused
from backend.schemas import ActivityChanges, NewActivity
from backend.timeline import list_activities

router = APIRouter(prefix="/api/activities")


def opened(connection: Connection, activity_id: int) -> dict:
    [activity] = list_activities(connection, activities.c.id == activity_id)
    return activity


@router.post("", status_code=201)
def log(connection: Writing, by: Author, new: NewActivity):
    if (new.contact_id is None) == (new.deal_id is None):
        raise Refused(about="Choose one contact or one deal")
    check_link(connection, contacts, "contact_id", new.contact_id)
    check_link(connection, deals, "deal_id", new.deal_id)
    return opened(connection, add(connection, activities, _tidy(new.model_dump()), by=by))


@router.patch("/{activity_id}")
def change(connection: Writing, by: Author, activity_id: RecordId, changes: ActivityChanges):
    activity = find(connection, activities, activity_id)
    fields = {**_tidy({**activity, **changes.sent()}), **changed(by)}
    connection.execute(update(activities).where(activities.c.id == activity_id).values(fields))
    return opened(connection, activity_id)


@router.delete("/{activity_id}", status_code=204)
def remove(connection: Writing, activity_id: RecordId) -> None:
    find(connection, activities, activity_id)
    connection.execute(delete(activities).where(activities.c.id == activity_id))


def _tidy(fields: dict) -> dict:
    """The next step and the done mark belong to a follow-up, and go when its date does."""
    if fields["follow_up_date"] is None:
        return {**fields, "next_step": None, "done": False}
    return fields
