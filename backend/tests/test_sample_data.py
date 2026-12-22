from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta

import pytest

from backend import figures
from backend.rules import OPEN_STAGES, STAGES, STATUSES, is_late, is_open
from backend.sample_data import sample_data

DAYS = [
    date(2026, 12, 18),
    date(2027, 1, 1),
    date(2027, 3, 1),
    date(2028, 2, 29),
    date(2026, 12, 31),
]


@pytest.fixture(params=DAYS, ids=str)
def day(request):
    return request.param


@pytest.fixture
def data(day):
    return sample_data(day)


def test_how_many_of_each(data):
    assert 19 <= len(data["organizations"]) <= 22
    assert len({one["industry"] for one in data["organizations"]}) >= 8
    assert 43 <= len(data["contacts"]) <= 47
    assert 75 <= len(data["activities"]) <= 85
    statuses = Counter(contact["status"] for contact in data["contacts"])
    assert set(statuses) == set(STATUSES)
    assert min(statuses.values()) >= 8


def test_open_deals(data, day):
    deals = [deal for deal in data["deals"] if is_open(deal["stage"])]
    assert len(deals) == 30
    assert {deal["stage"] for deal in deals} == set(OPEN_STAGES)
    late = [deal for deal in deals if is_late(deal, day)]
    assert len(late) == 4
    assert max(deal["close_date"] for deal in deals) <= day + timedelta(days=184)


def test_closed_deals(data, day):
    won = [deal for deal in data["deals"] if deal["stage"] == "Won"]
    lost = [deal for deal in data["deals"] if deal["stage"] == "Lost"]
    assert 34 <= len(won) <= 38
    assert len(lost) == 18
    assert {deal["furthest_stage"] for deal in lost} == set(OPEN_STAGES)
    assert all(month["deals"] > 0 for month in figures.months(data["deals"], day))


def test_follow_ups(data, day):
    due = [
        one["follow_up_date"]
        for one in data["activities"]
        if one["follow_up_date"] and not one["done"]
    ]
    assert len([one for one in due if one < day]) == 3
    assert len([one for one in due if one >= day]) >= 5


def test_nothing_that_has_happened_is_in_the_future(data, day):
    # The data can be loaded at any moment of the day, even just after midnight.
    midnight = datetime.combine(day, time())
    moments = [
        one["created_at"] for table in data if table != "stage_changes" for one in data[table]
    ]
    moments += [one["happened_at"] for one in data["activities"]]
    moments += [one["changed_at"] for one in data["stage_changes"]]
    assert max(moments) <= midnight
    assert all(deal["close_date"] <= day for deal in data["deals"] if not is_open(deal["stage"]))


def test_stage_changes_lead_to_each_deals_stage(data):
    history = defaultdict(list)
    for change in data["stage_changes"]:
        history[change["deal_id"]].append(change)
    for deal in data["deals"]:
        changes = history[deal["id"]]
        stages = [change["to_stage"] for change in changes]
        assert ([*stages] or [deal["stage"]])[-1] == deal["stage"]
        assert [change["from_stage"] for change in changes] == ["New", *stages][: len(changes)]
        times = [deal["created_at"], *(change["changed_at"] for change in changes)]
        assert times == sorted(times)
        opened = [stage for stage in ["New", *stages] if is_open(stage)]
        assert deal["furthest_stage"] == max(opened, key=STAGES.index)
        if not is_open(deal["stage"]):
            assert changes[-1]["changed_at"].date() == deal["close_date"]


def test_activities_on_a_deal_come_after_it_was_added(data):
    added = {deal["id"]: deal["created_at"] for deal in data["deals"]}
    for activity in data["activities"]:
        if activity["deal_id"]:
            assert activity["happened_at"] >= added[activity["deal_id"]]


def test_people_are_made_up(data):
    emails = [one["email"] for one in data["contacts"] if one["email"]]
    assert all(email.endswith("example.com") for email in emails)
    assert all("555" in one["phone"] for one in data["contacts"] if one["phone"])
    assert all(
        one["website"].endswith(".example.com") for one in data["organizations"] if one["website"]
    )


def test_the_same_day_gives_the_same_data(data, day):
    assert sample_data(day) == data


def test_places_in_each_column_run_from_0(data):
    for stage in STAGES:
        places = sorted(deal["position"] for deal in data["deals"] if deal["stage"] == stage)
        assert places == list(range(len(places)))


def test_the_figures_match_the_mockup():
    deals = sample_data(date(2026, 12, 18))["deals"]
    assert figures.open_pipeline(deals) == 1_270_200
    assert figures.expected_revenue(deals) == 543_980
    assert [month["revenue"] for month in figures.months(deals, date(2026, 12, 18))][-3:] == [
        118_000,
        94_000,
        71_000,
    ]
