import pytest
from sqlalchemy import update

from backend import db, settings
from backend.tests.conftest import DANA


@pytest.fixture
def column(api):
    """Four new deals, listed top to bottom. Each one added goes to the top."""
    ids = [api.deal(name)["id"] for name in ("D", "C", "B", "A")]
    return ids[::-1]


def order(api, stage="New"):
    deals = [deal for deal in api.get("deals") if deal["stage"] == stage]
    deals.sort(key=lambda deal: deal["position"])
    assert len({deal["position"] for deal in deals}) == len(deals)
    return [deal["id"] for deal in deals]


def move(api, deal, stage="New", before_id=None, **more):
    return api.post(f"deals/{deal}/move", {"stage": stage, "before_id": before_id, **more})


def stage_changes(api, deal):
    return [entry for entry in api.get(f"deals/{deal}")["timeline"] if entry["kind"] == "stage"]


def test_a_deal_thats_added_goes_to_the_top(api, column):
    assert order(api) == column


def test_moving_within_a_column(api, column):
    a, b, c, d = column
    move(api, d, before_id=a)
    assert order(api) == [d, a, b, c]
    move(api, d, before_id=c)
    assert order(api) == [a, b, d, c]
    move(api, a)
    assert order(api) == [b, d, c, a]
    assert stage_changes(api, a) == stage_changes(api, d) == []


def test_moving_to_another_column(api, column):
    a, b, c, d = column
    move(api, a, "Proposal")
    move(api, b, "Proposal")
    move(api, c, "Proposal", before_id=a)
    assert order(api, "Proposal") == [c, a, b]
    assert order(api) == [d]
    move(api, d, "Proposal", before_id=b)
    assert order(api, "Proposal") == [c, a, d, b]
    assert order(api) == []


def test_a_move_applies_the_rules_and_adds_one_entry(api, column):
    moved = move(api, column[0], "Won")
    assert (moved["stage"], moved["probability"], moved["close_date"]) == (
        "Won",
        100,
        "2026-12-18",
    )
    [entry] = stage_changes(api, column[0])
    assert (entry["from_stage"], entry["to_stage"], entry["at"]) == (
        "New",
        "Won",
        "2026-12-18T10:00",
    )


def test_a_probability_set_by_hand_survives_a_move_within_the_column(api, column):
    api.patch(f"deals/{column[0]}", {"probability": 40})
    assert move(api, column[0])["probability"] == 40


def test_reopening_by_a_move_needs_a_date(api, column):
    deal = column[0]
    move(api, deal, "Lost")
    body = {"stage": "Qualified", "before_id": None}
    assert api.refused("POST", f"deals/{deal}/move", body) == {
        "close_date": "Choose a new expected close date"
    }
    assert api.get(f"deals/{deal}")["stage"] == "Lost"
    reopened = move(api, deal, "Qualified", close_date="2026-12-18")
    assert (reopened["probability"], reopened["close_date"]) == (25, "2026-12-18")


def test_a_close_date_counts_only_when_reopening(api, column):
    assert move(api, column[0], "Qualified", close_date="2027-05-01")["close_date"] == "2026-12-01"
    assert move(api, column[0], "Won", close_date="2026-12-02")["close_date"] == "2026-12-18"


def test_moving_by_editing_goes_to_the_top(api, column):
    a, b, c, d = column
    move(api, a, "Proposal")
    api.patch(f"deals/{c}", {"stage": "Proposal"})
    assert order(api, "Proposal") == [c, a]
    api.patch(f"deals/{d}", {"name": "Still D"})
    assert order(api) == [b, d]
    assert len(stage_changes(api, c)) == 1
    assert stage_changes(api, d) == []


def test_a_before_id_that_isnt_in_the_column_changes_nothing(api, column):
    a, b, *_ = column
    move(api, a, "Proposal")
    everything = api.get("deals")
    for before in (a, 99, b):
        body = {"stage": "New", "before_id": before}
        errors = api.refused("POST", f"deals/{b}/move", body)
        assert errors == {"before_id": "The board has changed. Try moving the deal again"}
    assert api.get("deals") == everything


def test_moving_a_missing_deal(api):
    api.post("deals/99/move", {"stage": "New", "before_id": None}, expect=404)


def test_an_unknown_stage(api, column):
    assert api.refused("POST", f"deals/{column[0]}/move", {"stage": "Maybe"}) == {
        "stage": "Choose a stage"
    }


def test_a_move_numbers_the_column_from_0(api, column):
    move(api, column[0], "Proposal")
    move(api, column[1], "Proposal")
    move(api, column[3], before_id=column[2])
    places = {deal["id"]: deal["position"] for deal in api.get("deals")}
    assert places == {column[0]: 0, column[1]: 1, column[3]: 0, column[2]: 1}


# Undoing a stage change

CHANGED_SINCE = {"stage": "This deal has changed since it was moved, so the move can't be undone"}
KEPT = ("stage", "probability", "close_date", "position", "value", "name")


def undo(api, deal, **options):
    return api.post(f"deals/{deal}/undo-move", None, **options)


def refused_undo(api, deal):
    return api.refused("POST", f"deals/{deal}/undo-move", None)


def as_it_was(api, deal):
    found = api.get(f"deals/{deal}")
    return {name: found[name] for name in KEPT}


def dashboard_figures(api):
    dashboard = api.get("dashboard")
    return dashboard["funnel"], dashboard["months"], dashboard["recent"]


@pytest.mark.parametrize(
    ("start", "to", "close_date"),
    [
        ("Qualified", "Negotiation", None),  # Between open stages, past the furthest one.
        ("Proposal", "Won", None),
        ("Proposal", "Lost", None),
        ("Lost", "Qualified", "2027-02-01"),  # Reopened.
    ],
)
def test_an_undo_puts_back_what_the_move_changed(api, start, to, close_date):
    close = "2026-12-15" if start == "Lost" else "2026-12-01"
    for name in ("C", "B", "A"):
        api.deal(name, start, close_date=close)
    moved = api.deal("Moved", start, close_date=close)["id"]
    api.deal("Top", start, close_date=close)
    api.deal("Elsewhere", to, close_date="2026-12-10")
    before, figures = as_it_was(api, moved), dashboard_figures(api)

    move(api, moved, to, **({"close_date": close_date} if close_date else {}))
    assert as_it_was(api, moved) != before
    undone = undo(api, moved)

    assert {name: undone[name] for name in KEPT} == before
    assert order(api, start)[1] == moved
    assert stage_changes(api, moved) == []
    assert dashboard_figures(api) == figures


def test_an_undo_puts_back_a_probability_set_by_hand(api, column):
    api.patch(f"deals/{column[0]}", {"probability": 40})
    move(api, column[0], "Proposal")
    assert undo(api, column[0])["probability"] == 40


def test_an_undo_after_a_form_save_keeps_the_rest_of_the_save(api, column):
    api.patch(f"deals/{column[0]}", {"stage": "Proposal", "value": 5000, "probability": 60})
    undone = undo(api, column[0])
    assert (undone["stage"], undone["value"], undone["probability"]) == ("New", 5000, 10)


def test_an_undo_puts_the_deal_back_at_its_place_counted_from_the_top(api, column):
    a, b, c, d = column
    move(api, b, "Proposal")  # The column is now a, c and d, at places 0, 2 and 3.
    move(api, c, "Proposal")
    undo(api, c)
    assert order(api) == [a, c, d]


def test_an_undo_goes_back_to_the_same_count_when_the_column_has_changed(api, column):
    a, b, c, d = column
    move(api, c, "Proposal")
    move(api, a, "Won")
    undo(api, c)
    assert order(api) == [b, d, c]


def test_an_undo_is_marked_as_a_change_by_whoever_undid_it(api, column, clock):
    move(api, column[0], "Proposal")
    clock("2026-12-18T11:30")
    undone = undo(api.as_person(DANA), column[0])
    assert (undone["updated_by_name"], undone["updated_at"]) == ("Dana Reyes", "2026-12-18T11:30")
    assert api.get(f"deals/{column[0]}")["timeline"] == []


@pytest.mark.parametrize(
    "later",
    [
        lambda api, deal: api.patch(f"deals/{deal}", {"name": "Renamed"}),
        lambda api, deal: move(api, deal, "Proposal"),  # Within its column.
    ],
    ids=["an edit", "a move within its column"],
)
def test_an_undo_is_refused_after_any_later_save(api, column, later):
    # After another stage change, that one is the newest: see the test after the next.
    deal = column[0]
    move(api, deal, "Proposal")
    later(api, deal)
    everything = api.get("deals")
    assert refused_undo(api, deal) == CHANGED_SINCE
    assert api.get("deals") == everything


def test_an_undo_still_works_after_an_activity_or_another_card_shifting(api, column):
    a, b, c, _ = column
    move(api, a, "Proposal")
    api.activity(deal_id=a)
    move(api, b, "Proposal", before_id=a)
    move(api, c, "Proposal")
    assert undo(api, a)["stage"] == "New"


def test_only_the_newest_stage_change_can_be_undone_and_only_once(api, column):
    deal = column[0]
    move(api, deal, "Qualified")
    move(api, deal, "Proposal")
    assert undo(api, deal)["stage"] == "Qualified"
    assert refused_undo(api, deal) == CHANGED_SINCE
    assert api.get(f"deals/{deal}")["stage"] == "Qualified"


def test_a_deal_with_no_stage_change_has_nothing_to_undo(api, column):
    assert refused_undo(api, column[0]) == CHANGED_SINCE


def test_a_stage_change_from_before_undo_existed_cant_be_undone(api, column, database):
    move(api, column[0], "Proposal")
    engine = db.open_database(settings.sqlite_url(database))
    with engine.begin() as connection:
        empty = dict.fromkeys(
            ("from_probability", "from_close_date", "from_furthest_stage", "from_position")
        )
        connection.execute(update(db.stage_changes).values(empty))
    engine.dispose()
    assert refused_undo(api, column[0]) == CHANGED_SINCE


def test_undoing_a_deleted_deal(api, column):
    move(api, column[0], "Proposal")
    api.delete(f"deals/{column[0]}")
    undo(api, column[0], expect=404)
