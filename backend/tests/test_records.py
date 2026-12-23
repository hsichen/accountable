import pytest
import sqlalchemy
import sqlalchemy.exc
from sqlalchemy import insert

from backend.db import activities, contacts, deals, organizations, stage_changes
from backend.main import app
from backend.settings import now

NEW = {
    "organizations": {"name": "Vantry Logistics"},
    "contacts": {"name": "Joel Friedman"},
    "deals": {
        "name": "Lighting controls",
        "stage": "New",
        "value": 64000,
        "close_date": "2027-01-08",
    },
}
KINDS = list(NEW)


def rows(table):
    with app.state.engine.connect() as connection:
        return [dict(row) for row in connection.execute(table.select()).mappings()]


# ---------- each kind of record ----------


@pytest.mark.parametrize("kind", KINDS)
def test_a_record_can_be_added_listed_opened_changed_and_deleted(api, kind):
    added = api.post(kind, NEW[kind])
    assert [record["id"] for record in api.get(kind)] == [added["id"]]
    assert api.get(f"{kind}/{added['id']}")["name"] == NEW[kind]["name"]

    api.patch(f"{kind}/{added['id']}", {"name": "Another name"})
    assert api.get(kind)[0]["name"] == "Another name"

    api.delete(f"{kind}/{added['id']}")
    assert api.get(kind) == []


@pytest.mark.parametrize("kind", KINDS)
def test_two_records_can_share_a_name(api, kind):
    api.post(kind, NEW[kind])
    api.post(kind, NEW[kind])
    assert len(api.get(kind)) == 2


@pytest.mark.parametrize("kind", [*KINDS, "activities"])
def test_a_missing_record_is_not_found(api, kind):
    if kind != "activities":
        api.get(f"{kind}/99", expect=404)
    api.patch(f"{kind}/99", {}, expect=404)
    api.delete(f"{kind}/99", expect=404)


@pytest.mark.parametrize("kind", KINDS)
def test_a_new_record_never_takes_a_deleted_records_id(api, kind):
    first = api.post(kind, NEW[kind])["id"]
    api.delete(f"{kind}/{first}")
    assert api.post(kind, NEW[kind])["id"] > first


def test_what_an_organization_returns(api):
    assert api.organization(
        website="vantry.example.com", industry="Logistics", notes="Call first"
    ) == {
        "id": 1,
        "name": "Vantry Logistics",
        "website": "https://vantry.example.com",
        "industry": "Logistics",
        "notes": "Call first",
        "contact_count": 0,
        "deal_count": 0,
        "open_deal_count": 0,
        "open_value": 0,
        "created_at": "2026-12-18T10:00",
        "created_by_name": "Local user",
        "updated_at": None,
        "updated_by_name": None,
        "contacts": [],
        "deals": [],
    }


def test_what_a_contact_returns(api):
    organization = api.organization()["id"]
    fields = {"email": "joel@example.com", "phone": "555 0100", "job_title": "Buyer"}
    assert api.contact(organization_id=organization, **fields) == {
        "id": 1,
        "name": "Joel Friedman",
        **fields,
        "status": "Lead",
        "organization_id": organization,
        "organization_name": "Vantry Logistics",
        "activity_count": 0,
        "deal_count": 0,
        "created_at": "2026-12-18T10:00",
        "created_by_name": "Local user",
        "updated_at": None,
        "updated_by_name": None,
        "deals": [],
        "timeline": [],
    }


def test_what_a_deal_returns(api):
    organization = api.organization()["id"]
    contact = api.contact()["id"]
    deal = api.deal(organization_id=organization, contact_id=contact, probability=15)
    assert deal == {
        "id": 1,
        "name": "Lighting controls",
        "organization_id": organization,
        "organization_name": "Vantry Logistics",
        "contact_id": contact,
        "contact_name": "Joel Friedman",
        "stage": "New",
        "value": 1000,
        "probability": 15,
        "close_date": "2026-12-01",
        "position": 0,
        "activity_count": 0,
        "created_at": "2026-12-18T10:00",
        "created_by_name": "Local user",
        "updated_at": None,
        "updated_by_name": None,
        "timeline": [],
    }


def test_linked_records_are_listed(api):
    organization = api.organization()["id"]
    contact = api.contact(organization_id=organization)["id"]
    api.deal(organization_id=organization, contact_id=contact, value=500)
    api.deal("Past job", "Won", organization_id=organization, value=70)
    opened = api.get(f"organizations/{organization}")
    assert [one["name"] for one in opened["contacts"]] == ["Joel Friedman"]
    assert {one["name"] for one in opened["deals"]} == {"Lighting controls", "Past job"}
    assert (opened["open_deal_count"], opened["open_value"]) == (1, 500)
    assert [one["name"] for one in api.get(f"contacts/{contact}")["deals"]] == ["Lighting controls"]


# ---------- what's refused ----------


@pytest.mark.parametrize("blank", ["", "   ", None])
@pytest.mark.parametrize(
    ("kind", "field", "message"),
    [
        ("organizations", "name", "Enter a name"),
        ("contacts", "name", "Enter a name"),
        ("contacts", "status", "Choose a status"),
        ("deals", "name", "Enter a name"),
        ("deals", "stage", "Choose a stage"),
        ("deals", "value", "Enter a value"),
        ("deals", "close_date", "Choose a close date"),
    ],
)
def test_a_blank_required_field_is_refused(api, kind, field, message, blank):
    assert api.refused("POST", kind, {**NEW[kind], field: blank}) == {field: message}
    record = api.post(kind, NEW[kind])["id"]
    assert api.refused("PATCH", f"{kind}/{record}", {field: blank}) == {field: message}


def test_missing_required_fields_are_refused_together(api):
    assert api.refused("POST", "deals", {}) == {
        "name": "Enter a name",
        "value": "Enter a value",
        "close_date": "Choose a close date",
    }
    contact = api.contact()["id"]
    assert api.refused("POST", "activities", {"contact_id": contact}) == {
        "type": "Choose a type",
        "description": "Enter a description",
        "happened_at": "Choose when it happened",
    }


@pytest.mark.parametrize("blank", ["", "  "])
def test_a_blank_description_is_refused(api, blank):
    contact = api.contact()["id"]
    body = {
        "type": "Note",
        "contact_id": contact,
        "happened_at": "2026-12-18T09:00",
        "description": blank,
    }
    assert api.refused("POST", "activities", body) == {"description": "Enter a description"}


@pytest.mark.parametrize(
    ("changes", "message"),
    [
        ({"value": -1}, "The value can't be negative"),
        ({"value": 1_000_000_001}, "The value can't be more than $1,000,000,000"),
        ({"value": 10**30}, "The value can't be more than $1,000,000,000"),
        ({"value": 99.5}, "Enter whole dollars, with no cents"),
        ({"value": "lots"}, "Enter a value in dollars, such as 12,500"),
        ({"value": True}, "Enter a value in dollars, such as 12,500"),
        ({"probability": 101}, "Enter a probability from 0 to 100"),
        ({"probability": -1}, "Enter a probability from 0 to 100"),
        ({"probability": 12.5}, "Enter a probability from 0 to 100"),
        ({"stage": "Maybe"}, "Choose a stage"),
        ({"close_date": "soon"}, "Choose a close date"),
        ({"close_date": "0026-12-18"}, "Enter the year in full, such as 2026"),
        ({"name": "x" * 201}, "Use 200 characters or fewer"),
        ({"organization_id": 99}, "This organization no longer exists"),
        ({"contact_id": 99}, "This contact no longer exists"),
    ],
)
def test_deal_values_that_are_refused(api, changes, message):
    field = next(iter(changes))
    assert api.refused("POST", "deals", {**NEW["deals"], **changes}) == {field: message}
    assert api.get("deals") == []


def test_limits_themselves_are_accepted(api):
    deal = api.deal("x" * 200, value=1_000_000_000, probability=100)
    assert deal["value"] == 1_000_000_000
    assert api.deal(value=0, probability=0)["value"] == 0


def test_an_activity_is_about_exactly_one_thing(api):
    contact, deal = api.contact()["id"], api.deal()["id"]
    body = {"type": "Note", "description": "Hello", "happened_at": "2026-12-18T09:00"}
    message = {"about": "Choose one contact or one deal"}
    assert api.refused("POST", "activities", body) == message
    assert (
        api.refused("POST", "activities", {**body, "contact_id": contact, "deal_id": deal})
        == message
    )
    assert api.refused("POST", "activities", {**body, "contact_id": 99}) == {
        "contact_id": "This contact no longer exists"
    }
    assert api.refused("POST", "activities", {**body, "deal_id": 99}) == {
        "deal_id": "This deal no longer exists"
    }


def test_an_activity_cannot_have_happened_in_the_future(api):
    contact = api.contact()["id"]
    body = {"type": "Note", "description": "Hello", "contact_id": contact}
    message = {"happened_at": "This can't be in the future"}
    assert api.refused("POST", "activities", {**body, "happened_at": "2026-12-18T10:05"}) == message
    logged = api.post("activities", {**body, "happened_at": "2026-12-18T10:00"})
    assert (
        api.refused("PATCH", f"activities/{logged['id']}", {"happened_at": "2026-12-19T09:00"})
        == message
    )


def test_long_text_is_refused(api):
    assert api.refused("POST", "organizations", {"name": "A", "notes": "x" * 5001}) == {
        "notes": "Use 5,000 characters or fewer"
    }
    assert len(api.organization(notes="x" * 5000)["notes"]) == 5000


def test_spaces_are_trimmed_and_blank_optional_fields_are_empty(api):
    contact = api.contact("  Joel Friedman ", email=" joel@example.com ", phone="  ")
    assert (contact["name"], contact["email"], contact["phone"]) == (
        "Joel Friedman",
        "joel@example.com",
        None,
    )


def test_names_are_kept_exactly_as_typed(api):
    assert api.organization("Smith & Sons <b>")["name"] == "Smith & Sons <b>"


@pytest.mark.parametrize(
    ("typed", "saved"),
    [
        ("vantry.example.com", "https://vantry.example.com"),
        ("http://vantry.example.com/a?b=c", "http://vantry.example.com/a?b=c"),
        ("HTTPS://Vantry.example.com", "HTTPS://Vantry.example.com"),
        ("vantry.example.com:8080", "https://vantry.example.com:8080"),
        ("", None),
    ],
)
def test_websites_that_are_accepted(api, typed, saved):
    assert api.organization(website=typed)["website"] == saved


@pytest.mark.parametrize(
    "typed",
    [
        "javascript:alert(1)",
        "javascript://example.com/%0Aalert(1)",
        "ftp://example.com",
        "vantry",
        "two words.com",
        "https://",
        "https://user@example.com",
        "data:text/html,hi",
        "example.com:port",
    ],
)
def test_websites_that_are_refused(api, typed):
    message = {"website": "Enter a web address, such as example.com"}
    assert api.refused("POST", "organizations", {"name": "A", "website": typed}) == message


@pytest.mark.parametrize(
    "typed", ["joel", "joel@", "@example.com", "joel@example", "a b@example.com"]
)
def test_emails_that_are_refused(api, typed):
    message = {"email": "Enter an email address, such as name@example.com"}
    assert api.refused("POST", "contacts", {"name": "A", "email": typed}) == message


def test_a_body_that_is_not_json_is_refused_in_plain_words(api):
    response = api.client.post(
        "/api/deals", content="{", headers={"content-type": "application/json"}
    )
    assert response.status_code == 422
    assert list(response.json()) == ["errors"]


# ---------- changing ----------


def test_a_change_touches_only_the_fields_sent(api):
    contact = api.contact(email="joel@example.com", phone="555 0100")
    changed = api.patch(f"contacts/{contact['id']}", {"phone": None, "status": "Customer"})
    assert (changed["email"], changed["phone"], changed["status"]) == (
        "joel@example.com",
        None,
        "Customer",
    )


def test_changing_a_deals_stage_applies_the_rules(api):
    deal = api.deal(close_date="2027-01-08")["id"]
    won = api.patch(f"deals/{deal}", {"stage": "Won"})
    assert (won["probability"], won["close_date"]) == (100, "2026-12-18")
    assert "close_date" in api.refused("PATCH", f"deals/{deal}", {"stage": "New"})
    assert api.refused("PATCH", f"deals/{deal}", {"probability": 50}) == {
        "probability": "A won deal is always 100%"
    }
    reopened = api.patch(f"deals/{deal}", {"stage": "Proposal", "close_date": "2027-02-01"})
    assert (reopened["probability"], reopened["close_date"]) == (50, "2027-02-01")


# ---------- a new organization or contact, added with a deal ----------


def test_a_deal_can_bring_a_new_organization_and_contact(api):
    deal = api.deal(new_organization_name=" Northside Clinic ", new_contact_name="Ada Reyes")
    assert (deal["organization_name"], deal["contact_name"]) == (
        "Northside Clinic",
        "Ada Reyes",
    )
    contact = api.get("contacts")[0]
    assert (contact["organization_id"], contact["status"]) == (
        deal["organization_id"],
        "Lead",
    )


def test_a_new_contact_joins_the_deals_existing_organization(api):
    organization = api.organization()["id"]
    deal = api.deal(organization_id=organization)["id"]
    changed = api.patch(f"deals/{deal}", {"new_contact_name": "Ada Reyes"})
    assert changed["contact_name"] == "Ada Reyes"
    assert api.get("contacts")[0]["organization_id"] == organization


def test_a_contact_can_bring_a_new_organization(api):
    contact = api.contact(new_organization_name="Northside Clinic")
    assert contact["organization_name"] == "Northside Clinic"
    changed = api.patch(f"contacts/{contact['id']}", {"new_organization_name": "Southside Clinic"})
    assert changed["organization_name"] == "Southside Clinic"


@pytest.mark.parametrize(
    "problem",
    [{"value": -1}, {"close_date": "2027-01-08", "stage": "Won"}, {"contact_id": 99}],
)
def test_a_refused_deal_leaves_nothing_behind(api, problem):
    new = {"new_organization_name": "Northside Clinic"}
    if "contact_id" not in problem:
        new["new_contact_name"] = "Ada Reyes"
    api.refused("POST", "deals", {**NEW["deals"], **new, **problem})
    assert api.get("deals") == api.get("contacts") == api.get("organizations") == []


# ---------- deleting ----------


def test_deleting_an_organization_keeps_its_contacts_and_deals(api):
    organization = api.organization()["id"]
    api.contact(organization_id=organization)
    api.deal(stage="Won", organization_id=organization, value=700)
    listed = api.get("organizations")[0]
    assert (listed["contact_count"], listed["deal_count"]) == (1, 1)

    api.delete(f"organizations/{organization}")
    contact, deal = api.get("contacts")[0], api.get("deals")[0]
    assert (contact["organization_id"], contact["organization_name"]) == (None, None)
    assert (deal["organization_id"], deal["stage"], deal["value"]) == (None, "Won", 700)
    assert deal["close_date"] == "2026-12-01"


def test_deleting_a_contact_deletes_only_their_own_activities(api):
    contact = api.contact()["id"]
    deal = api.deal(contact_id=contact)["id"]
    api.activity("About Joel", contact_id=contact)
    api.activity("About the deal", deal_id=deal)
    listed = api.get("contacts")[0]
    assert (listed["activity_count"], listed["deal_count"]) == (1, 1)

    api.delete(f"contacts/{contact}")
    kept = api.get(f"deals/{deal}")
    assert (kept["contact_id"], kept["contact_name"]) == (None, None)
    assert [row["description"] for row in rows(activities)] == ["About the deal"]


def test_deleting_a_deal_deletes_its_activities_and_stage_changes(api):
    contact = api.contact()["id"]
    deal, other = api.deal(contact_id=contact)["id"], api.deal("Other")["id"]
    for one in (deal, other):
        api.activity(deal_id=one)
        api.patch(f"deals/{one}", {"stage": "Qualified"})
    api.activity(contact_id=contact)
    assert {one["id"]: one["activity_count"] for one in api.get("deals")} == {
        deal: 1,
        other: 1,
    }

    api.delete(f"deals/{deal}")
    assert [row["deal_id"] for row in rows(stage_changes)] == [other]
    assert [row["deal_id"] for row in rows(activities)] == [other, None]
    assert api.get(f"contacts/{contact}")["deal_count"] == 0


# ---------- the database's own checks ----------


@pytest.mark.parametrize(
    ("table", "changes"),
    [
        (contacts, {"status": "Friend"}),
        (deals, {"stage": "Maybe"}),
        (deals, {"value": -1}),
        (deals, {"probability": 101}),
        (deals, {"furthest_stage": "Won"}),
        (activities, {"type": "Fax"}),
        (activities, {"contact_id": None}),
        (activities, {"deal_id": 1}),
    ],
)
def test_the_database_refuses_what_should_never_be_saved(api, table, changes):
    good = {
        contacts: {"name": "A", "status": "Lead"},
        deals: {
            "name": "A",
            "stage": "New",
            "furthest_stage": "New",
            "value": 1,
            "probability": 1,
            "close_date": now().date(),
            "position": 0,
        },
        activities: {
            "type": "Note",
            "description": "A",
            "happened_at": now(),
            "contact_id": 1,
            "done": False,
        },
    }[table]
    with app.state.engine.connect() as connection:
        connection.execute(insert(table).values(created_at=now(), **good))
        with pytest.raises(sqlalchemy.exc.IntegrityError):
            connection.execute(insert(table).values(created_at=now(), **{**good, **changes}))


def test_all_five_tables_exist(api):
    names = sqlalchemy.inspect(app.state.engine).get_table_names()
    assert {"organizations", "contacts", "deals", "activities", "stage_changes"} <= set(names)
    assert organizations.dialect_options["sqlite"]["autoincrement"]
