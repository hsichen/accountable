from datetime import date, timedelta

import pytest

from backend import rules
from backend.rules import Refused, change_deal, start_deal

TODAY = date(2026, 12, 18)
YESTERDAY = TODAY - timedelta(days=1)
TOMORROW = TODAY + timedelta(days=1)
SPRING = date(2027, 3, 12)


def deal(stage="New", furthest=None, close=SPRING, probability=None):
    return {
        "stage": stage,
        "probability": rules.USUAL_PROBABILITY[stage] if probability is None else probability,
        "close_date": close,
        "furthest_stage": furthest or (stage if stage in rules.OPEN_STAGES else "New"),
    }


@pytest.mark.parametrize(
    ("stage", "probability"),
    [
        ("New", 10),
        ("Qualified", 25),
        ("Proposal", 50),
        ("Negotiation", 75),
        ("Won", 100),
        ("Lost", 0),
    ],
)
def test_a_new_deal_takes_its_stages_usual_probability(stage, probability):
    assert start_deal(stage, None, TODAY, TODAY)["probability"] == probability


@pytest.mark.parametrize(
    ("stage", "furthest"),
    [("New", "New"), ("Negotiation", "Negotiation"), ("Won", "New"), ("Lost", "New")],
)
def test_a_new_deals_furthest_stage(stage, furthest):
    assert start_deal(stage, None, TODAY, TODAY)["furthest_stage"] == furthest


def test_a_new_deal_can_have_its_own_probability():
    assert start_deal("New", 40, SPRING, TODAY)["probability"] == 40


def test_a_deal_added_as_won_with_no_close_date_closes_today():
    assert start_deal("Won", None, None, TODAY)["close_date"] == TODAY


def test_an_open_deal_needs_a_close_date():
    with pytest.raises(Refused) as refused:
        start_deal("New", None, None, TODAY)
    assert refused.value.errors == {"close_date": "Choose a close date"}


def test_moving_between_open_stages():
    assert change_deal(deal("New"), {"stage": "Proposal"}, TODAY) == {
        "stage": "Proposal",
        "probability": 50,
        "furthest_stage": "Proposal",
        "close_date": SPRING,
    }


def test_a_probability_set_by_hand_is_kept_until_the_stage_changes():
    by_hand = {**deal("New"), **change_deal(deal("New"), {"probability": 40}, TODAY)}
    assert by_hand["probability"] == 40
    assert change_deal(by_hand, {}, TODAY)["probability"] == 40
    assert change_deal(by_hand, {"stage": "New"}, TODAY)["probability"] == 40
    assert change_deal(by_hand, {"stage": "Qualified"}, TODAY)["probability"] == 25


def test_a_form_can_change_the_stage_and_the_probability_together():
    assert (
        change_deal(deal("New"), {"stage": "Qualified", "probability": 60}, TODAY)["probability"]
        == 60
    )


def test_moving_to_won_and_then_to_lost():
    won = change_deal(deal("Proposal"), {"stage": "Won"}, YESTERDAY)
    assert (won["probability"], won["close_date"]) == (100, YESTERDAY)
    lost = change_deal(won, {"stage": "Lost"}, TODAY)
    assert (lost["probability"], lost["close_date"]) == (0, TODAY)
    assert lost["furthest_stage"] == "Proposal"


def test_moving_back_keeps_the_furthest_stage():
    moved = change_deal(deal("Negotiation"), {"stage": "Qualified"}, TODAY)
    assert moved["furthest_stage"] == "Negotiation"


def test_a_lost_deal_counts_up_to_the_stage_it_was_lost_from():
    lost = change_deal(deal("Qualified", furthest="Negotiation"), {"stage": "Lost"}, TODAY)
    assert lost["furthest_stage"] == "Qualified"


def test_won_by_mistake_then_reopened():
    won = change_deal(deal("Proposal"), {"stage": "Won"}, TODAY)
    reopened = change_deal(won, {"stage": "Proposal", "close_date": SPRING}, TODAY)
    assert reopened == {
        "stage": "Proposal",
        "probability": 50,
        "furthest_stage": "Proposal",
        "close_date": SPRING,
    }


@pytest.mark.parametrize("changes", [{}, {"close_date": YESTERDAY}])
def test_reopening_needs_a_date_of_today_or_later(changes):
    with pytest.raises(Refused) as refused:
        change_deal(deal("Won", close=YESTERDAY), {"stage": "New", **changes}, TODAY)
    assert list(refused.value.errors) == ["close_date"]


def test_reopening_to_close_today_is_accepted():
    changes = {"stage": "New", "close_date": TODAY}
    assert change_deal(deal("Won", close=YESTERDAY), changes, TODAY)["close_date"] == TODAY


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_a_closed_deals_close_date_cannot_be_in_the_future(stage):
    with pytest.raises(Refused):
        change_deal(deal(stage, close=TODAY), {"close_date": TOMORROW}, TODAY)
    with pytest.raises(Refused):
        start_deal(stage, None, TOMORROW, TODAY)
    with pytest.raises(Refused):
        change_deal(deal("New"), {"stage": stage, "close_date": TOMORROW}, TODAY)
    assert (
        change_deal(deal(stage, close=TODAY), {"close_date": YESTERDAY}, TODAY)["close_date"]
        == YESTERDAY
    )


def test_a_closed_deals_probability_cannot_change():
    with pytest.raises(Refused) as refused:
        change_deal(deal("Won", close=TODAY), {"probability": 90}, TODAY)
    assert refused.value.errors == {"probability": "A won deal is always 100%"}
    with pytest.raises(Refused):
        start_deal("Lost", 10, TODAY, TODAY)
    assert change_deal(deal("Won", close=TODAY), {"probability": 100}, TODAY)["probability"] == 100


def test_an_open_deal_can_have_a_past_close_date_and_is_late():
    late = change_deal(deal("New"), {"close_date": YESTERDAY}, TODAY)
    assert late["close_date"] == YESTERDAY
    assert rules.is_late(late, TODAY)
    assert rules.is_late(start_deal("New", None, YESTERDAY, TODAY), TODAY)


def test_what_is_not_late():
    assert not rules.is_late(deal("New", close=TODAY), TODAY)
    assert not rules.is_late(deal("Won", close=YESTERDAY), TODAY)
