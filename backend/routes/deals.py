from fastapi import APIRouter
from sqlalchemy import Connection, bindparam, delete, insert, select, update

from backend import settings
from backend.auth import Author, Person
from backend.db import Reading, Writing, activities, contacts, deals, stage_changes
from backend.records import (
    RecordId,
    add,
    changed,
    check_link,
    find,
    link_organization,
    list_deals,
    only,
)
from backend.rules import Refused, change_deal, is_reopening, start_deal
from backend.schemas import DealChanges, Move, NewDeal
from backend.timeline import timeline

router = APIRouter(prefix="/api/deals")


def opened(connection: Connection, deal_id: int) -> dict:
    return {
        **only(list_deals(connection, deals.c.id == deal_id)),
        "timeline": timeline(connection, deal_id=deal_id),
    }


@router.get("")
def list_all(connection: Reading):
    return list_deals(connection)


@router.get("/{deal_id}")
def open_one(connection: Reading, deal_id: RecordId):
    return opened(connection, deal_id)


@router.post("", status_code=201)
def add_one(connection: Writing, by: Author, new: NewDeal):
    fields = new.model_dump()
    fields |= start_deal(new.stage, new.probability, new.close_date, settings.today())
    _link(connection, fields, fields["organization_id"], by=by)
    deal_id = add(connection, deals, {**fields, "position": 0}, by=by)
    _place(connection, deal_id, new.stage, at_top=True)
    return opened(connection, deal_id)


@router.patch("/{deal_id}")
def change(connection: Writing, by: Author, deal_id: RecordId, changes: DealChanges):
    deal = find(connection, deals, deal_id)
    fields = changes.sent()
    ruled = change_deal(deal, fields, settings.today())
    _link(connection, fields, deal["organization_id"], by=by)
    _save(connection, deal, {**fields, **ruled}, by=by)
    if ruled["stage"] != deal["stage"]:
        _place(connection, deal_id, ruled["stage"], at_top=True)
    return opened(connection, deal_id)


@router.post("/{deal_id}/move")
def move(connection: Writing, by: Author, deal_id: RecordId, to: Move):
    deal = find(connection, deals, deal_id)
    changes = {"stage": to.stage}
    if is_reopening(deal["stage"], to.stage) and to.close_date:
        changes["close_date"] = to.close_date
    _save(connection, deal, change_deal(deal, changes, settings.today()), by=by)
    _place(connection, deal_id, to.stage, before_id=to.before_id)
    return opened(connection, deal_id)


@router.delete("/{deal_id}", status_code=204)
def remove(connection: Writing, deal_id: RecordId) -> None:
    find(connection, deals, deal_id)
    for table in (activities, stage_changes):
        connection.execute(delete(table).where(table.c.deal_id == deal_id))
    connection.execute(delete(deals).where(deals.c.id == deal_id))


def _link(connection: Connection, fields: dict, organization_id: int | None, *, by: Person) -> None:
    """Checks the links, and adds an organization or contact that was given by name."""
    link_organization(connection, fields, by=by)
    name = fields.pop("new_contact_name", None)
    if name:
        joins = fields.get("organization_id", organization_id)
        fields["contact_id"] = add(
            connection,
            contacts,
            {"name": name, "status": "Lead", "organization_id": joins},
            by=by,
        )
    check_link(connection, contacts, "contact_id", fields.get("contact_id"))


def _save(connection: Connection, deal: dict, fields: dict, *, by: Person) -> None:
    """Saves the deal itself, marked as changed. The deals around it in its column aren't."""
    marked = {**fields, **changed(by)}
    connection.execute(update(deals).where(deals.c.id == deal["id"]).values(marked))
    if fields["stage"] != deal["stage"]:
        connection.execute(
            insert(stage_changes).values(
                deal_id=deal["id"],
                from_stage=deal["stage"],
                to_stage=fields["stage"],
                changed_at=settings.now(),
            )
        )


def _place(
    connection: Connection,
    deal_id: int,
    stage: str,
    *,
    before_id: int | None = None,
    at_top: bool = False,
) -> None:
    """Puts a deal in its column and numbers the column from 0."""
    column = list(
        connection.scalars(
            select(deals.c.id)
            .where(deals.c.stage == stage, deals.c.id != deal_id)
            .order_by(deals.c.position, deals.c.id)
        )
    )
    if at_top:
        place = 0
    elif before_id is None:
        place = len(column)
    elif before_id in column:
        place = column.index(before_id)
    else:
        raise Refused(before_id="The board has changed. Try moving the deal again")
    column.insert(place, deal_id)
    connection.execute(
        update(deals).where(deals.c.id == bindparam("deal")).values(position=bindparam("place")),
        [{"deal": one, "place": place} for place, one in enumerate(column)],
    )
