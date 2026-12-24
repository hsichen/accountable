"""Activities and stage changes merged, newest first."""

from sqlalchemy import Connection, select

from backend.db import activities, contacts, deals, organizations, stage_changes, users
from backend.records import to_minute
from backend.rules import can_undo

_contact_organization = organizations.alias("contact_organization")
_deal_organization = organizations.alias("deal_organization")

_about_deal = (
    deals.c.name.label("deal_name"),
    _deal_organization.c.name.label("deal_organization_name"),
)


def timeline(
    connection: Connection,
    *,
    contact_id: int | None = None,
    deal_id: int | None = None,
    limit: int | None = None,
) -> list[dict]:
    """Everything that happened with a contact or a deal, or everywhere when neither is given.

    A contact's timeline includes the deals where they're the main contact.
    """
    about_activity, about_change = [], []
    if contact_id is not None:
        about_activity = [
            (activities.c.contact_id == contact_id) | (deals.c.contact_id == contact_id)
        ]
        about_change = [deals.c.contact_id == contact_id]
    if deal_id is not None:
        about_activity = [activities.c.deal_id == deal_id]
        about_change = [stage_changes.c.deal_id == deal_id]

    changes = (
        select(stage_changes, *_about_deal, deals.c.updated_at.label("deal_updated_at"))
        .select_from(
            stage_changes.join(deals, stage_changes.c.deal_id == deals.c.id).outerjoin(
                _deal_organization, deals.c.organization_id == _deal_organization.c.id
            )
        )
        .where(*about_change)
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
        .limit(limit)
    )
    changes = list(connection.execute(changes).mappings())
    # Only a deal's own timeline offers to undo its newest stage change.
    newest = changes[0]["id"] if deal_id is not None and changes else None
    entries = [
        (_when_added(row["changed_at"], row), _change(row, newest=row["id"] == newest))
        for row in changes
    ]
    entries += [
        (_when_added(row["created_at"], row, row["happened_at"]), _activity(row))
        for row in _find_activities(connection, *about_activity, limit=limit)
    ]
    entries.sort(key=lambda entry: entry[0], reverse=True)
    return [entry for _, entry in entries[:limit]]


def list_activities(connection: Connection, *where) -> list[dict]:
    return [_activity(row) for row in _find_activities(connection, *where)]


def _when_added(added_at, row, happened_at=None):
    # Times are shown to the minute. Within the same minute, the one added last comes first.
    shown = (happened_at or added_at).replace(second=0, microsecond=0)
    return shown, added_at, row["id"]


def _find_activities(connection: Connection, *where, limit: int | None = None):
    query = (
        select(
            activities,
            contacts.c.name.label("contact_name"),
            _contact_organization.c.name.label("contact_organization_name"),
            *_about_deal,
            users.c.name.label("created_by_name"),
        )
        .select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id)
            .outerjoin(users, activities.c.created_by == users.c.id)
            .outerjoin(deals, activities.c.deal_id == deals.c.id)
            .outerjoin(
                _contact_organization,
                contacts.c.organization_id == _contact_organization.c.id,
            )
            .outerjoin(_deal_organization, deals.c.organization_id == _deal_organization.c.id)
        )
        .where(*where)
        .order_by(
            activities.c.happened_at.desc(),
            activities.c.created_at.desc(),
            activities.c.id.desc(),
        )
        .limit(limit)
    )
    return connection.execute(query).mappings()


def _activity(row) -> dict:
    kind = "deal" if row["deal_id"] is not None else "contact"
    return {
        "kind": "activity",
        "id": row["id"],
        "type": row["type"],
        "description": row["description"],
        "at": to_minute(row["happened_at"]),
        "follow_up_date": row["follow_up_date"],
        "next_step": row["next_step"],
        "done": row["done"],
        "created_by_name": row["created_by_name"],
        "about": _about(row, kind),
    }


def _change(row, *, newest: bool) -> dict:
    return {
        "kind": "stage",
        "id": row["id"],
        "from_stage": row["from_stage"],
        "to_stage": row["to_stage"],
        "at": to_minute(row["changed_at"]),
        "can_undo": newest and can_undo(row, {"updated_at": row["deal_updated_at"]}),
        "about": _about(row, "deal"),
    }


def _about(row, kind: str) -> dict:
    return {
        "kind": kind,
        "id": row[f"{kind}_id"],
        "name": row[f"{kind}_name"],
        "organization_name": row[f"{kind}_organization_name"],
    }
