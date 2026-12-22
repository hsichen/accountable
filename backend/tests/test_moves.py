import pytest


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
