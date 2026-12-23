"""Who added a record and who last changed it, and the viewer's own time."""

from sqlalchemy import select

from backend import auth, settings
from backend.auth import Person
from backend.db import activities, open_database, users
from backend.tests.conftest import DANA, SAM

NEW_CALL = {"type": "Call", "description": "Left a message"}


def authors(record: dict) -> tuple:
    return record["created_by_name"], record["updated_by_name"]


def stored(query):
    """Reads the test's database directly, for what the API doesn't show."""
    engine = open_database(settings.sqlite_url(settings.database_path()))
    with engine.connect() as connection:
        found = connection.execute(query).scalars().all()
    engine.dispose()
    return found


# Who added it and who changed it


def test_a_record_shows_who_added_it_and_nobody_changed_it(api):
    api.as_person(DANA)
    organization = api.organization()
    assert authors(organization) == ("Dana Reyes", None)
    assert organization["updated_at"] is None
    assert authors(api.get("organizations")[0]) == ("Dana Reyes", None)


def test_a_change_shows_who_made_it_and_when(api, clock):
    organization = api.as_person(DANA).organization()["id"]
    clock("2026-12-19T15:30")
    changed = api.as_person(SAM).patch(f"organizations/{organization}", {"notes": "Call first"})
    assert authors(changed) == ("Dana Reyes", "Sam Ortiz")
    assert changed["created_at"] == "2026-12-18T10:00"
    assert changed["updated_at"] == "2026-12-19T15:30"


def test_each_kind_of_record_keeps_its_authors(api):
    api.as_person(DANA)
    contact = api.contact()["id"]
    deal = api.deal()["id"]
    activity = api.activity(deal_id=deal)["id"]
    api.as_person(SAM)
    assert authors(api.patch(f"contacts/{contact}", {"phone": "555 0100"})) == (
        "Dana Reyes",
        "Sam Ortiz",
    )
    assert authors(api.patch(f"deals/{deal}", {"value": 2000})) == ("Dana Reyes", "Sam Ortiz")
    logged = api.patch(f"activities/{activity}", {"description": "Spoke to Joel"})
    assert logged["created_by_name"] == "Dana Reyes"


def test_moving_a_deal_marks_only_that_deal(api):
    api.as_person(DANA)
    below, moved = api.deal("Below")["id"], api.deal("Moved")["id"]
    api.as_person(SAM).post(f"deals/{moved}/move", {"stage": "New", "before_id": None})
    assert api.get(f"deals/{moved}")["updated_by_name"] == "Sam Ortiz"
    assert api.get(f"deals/{below}")["updated_by_name"] is None


def test_ticking_an_activity_done_is_a_change(api):
    api.as_person(DANA)
    deal = api.deal()["id"]
    activity = api.activity(deal_id=deal, follow_up_date="2026-12-21")["id"]
    api.as_person(SAM).patch(f"activities/{activity}", {"done": True})
    assert stored(select(activities.c.updated_by)) == ["sam"]


def test_linking_a_contact_doesnt_change_its_organization(api):
    organization = api.as_person(DANA).organization()["id"]
    api.as_person(SAM).contact(organization_id=organization)
    assert api.get(f"organizations/{organization}")["updated_by_name"] is None


def test_an_organization_added_from_a_picker_is_added_by_whoever_saves(api):
    deal = api.as_person(SAM).deal(new_organization_name="Hollis Brewing", new_contact_name="Ana")
    assert api.get(f"organizations/{deal['organization_id']}")["created_by_name"] == "Sam Ortiz"
    assert api.get(f"contacts/{deal['contact_id']}")["created_by_name"] == "Sam Ortiz"


def test_who_added_it_comes_from_the_sign_in_never_the_request(api):
    api.as_person(DANA)
    added = api.post("organizations", {"name": "Vantry", "created_by": "sam", "updated_by": "sam"})
    assert authors(added) == ("Dana Reyes", None)


def test_a_new_name_shows_after_the_persons_next_change(api):
    organization = api.as_person(DANA).organization()["id"]
    renamed = Person(DANA.id, DANA.email, "Dana Reyes-Ortiz")
    api.as_person(renamed).get("me")
    assert api.get(f"organizations/{organization}")["created_by_name"] == "Dana Reyes-Ortiz"


def test_reading_doesnt_write_the_person(api):
    api.as_person(DANA).get("deals")
    assert stored(select(users.c.id)) == []


def test_someone_removed_keeps_their_name_on_what_they_added(api):
    # Removing a person happens in Supabase, so Accountable only stops seeing them.
    organization = api.as_person(DANA).organization()["id"]
    api.as_person(auth.LOCAL_USER)
    assert api.get(f"organizations/{organization}")["created_by_name"] == "Dana Reyes"


# The viewer's time


def test_today_is_the_viewers(api, clock):
    clock("2026-12-18T23:30")  # Already the 19th in Tokyo, still the 18th in Los Angeles.
    deal = api.deal(close_date="2026-12-30")["id"]
    in_tokyo = api.in_time_zone("Asia/Tokyo").post(f"deals/{deal}/move", {"stage": "Won"})
    assert in_tokyo["close_date"] == "2026-12-19"
    in_los_angeles = api.in_time_zone("America/Los_Angeles").patch(
        f"deals/{deal}", {"stage": "Lost"}
    )
    assert in_los_angeles["close_date"] == "2026-12-18"


def test_a_time_is_sent_and_shown_in_the_viewers_zone_and_kept_in_utc(api):
    deal = api.deal()["id"]
    api.in_time_zone("America/Los_Angeles")
    logged = api.activity(deal_id=deal, happened_at="2026-12-17T09:00")
    assert logged["at"] == "2026-12-17T09:00"
    assert api.in_time_zone("UTC").get(f"deals/{deal}")["timeline"][0]["at"] == "2026-12-17T17:00"
    assert api.in_time_zone("Asia/Tokyo").get(f"deals/{deal}")["timeline"][0]["at"] == (
        "2026-12-18T02:00"
    )


def test_the_future_is_the_future_in_every_zone(api, clock):
    clock("2026-12-18T18:00")  # 10:00 in Los Angeles.
    deal = api.deal()["id"]
    api.in_time_zone("America/Los_Angeles")
    api.activity(deal_id=deal, happened_at="2026-12-18T09:59")
    errors = api.refused(
        "POST", "activities", {**NEW_CALL, "deal_id": deal, "happened_at": "2026-12-18T10:30"}
    )
    assert errors == {"happened_at": "This can't be in the future"}


def test_an_unknown_zone_is_utc(api):
    deal = api.deal()["id"]
    logged = api.in_time_zone("Not/AZone").activity(deal_id=deal, happened_at="2026-12-17T09:00")
    assert api.in_time_zone("UTC").get(f"deals/{deal}")["timeline"][0]["at"] == logged["at"]


def test_the_dashboards_months_are_the_viewers(api, clock):
    clock("2026-12-31T23:30")  # Already January in Tokyo.
    tokyo = api.in_time_zone("Asia/Tokyo").get("dashboard")["months"][-1]
    los_angeles = api.in_time_zone("America/Los_Angeles").get("dashboard")["months"][-1]
    assert (tokyo["month"], los_angeles["month"]) == ("2027-01", "2026-12")
