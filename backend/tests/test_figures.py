import itertools
from datetime import date, datetime, timedelta

import pytest

from backend import figures

TODAY = date(2026, 12, 18)
THIS_YEAR = datetime(2026, 6, 1, 9)


def deal(
    stage="New",
    value=100,
    furthest=None,
    created=THIS_YEAR,
    probability=50,
    close=TODAY,
):
    return {
        "stage": stage,
        "value": value,
        "furthest_stage": furthest or (stage if stage in figures.OPEN_STAGES else "New"),
        "created_at": created,
        "probability": probability,
        "close_date": close,
    }


WORKED_EXAMPLE = [
    deal("Won", 100, "New"),
    deal("Qualified", 50, "Negotiation"),
    deal("Lost", 30, "Proposal"),
    deal("Lost", 20, "New"),
    deal("New", 10),
    deal("Won", 999, "Negotiation", created=datetime(2025, 11, 18, 9)),
]


def test_the_funnels_worked_example():
    assert [tuple(step.values()) for step in figures.funnel(WORKED_EXAMPLE, TODAY)] == [
        # stage, value, deals, open, lost
        ("New", 210, 5, 10, 20),
        ("Qualified", 180, 3, 0, 0),
        ("Proposal", 180, 3, 0, 30),
        ("Negotiation", 150, 2, 50, 0),
        ("Won", 100, 1, 0, 0),
    ]
    assert list(figures.funnel([], TODAY)[0]) == [
        "stage",
        "value",
        "deals",
        "open",
        "lost",
    ]


def test_nothing_goes_missing_between_steps():
    stages = [*figures.OPEN_STAGES, "Won", "Lost"]
    every_kind = [
        deal(stage, 7**place + 3, furthest)
        for place, (stage, furthest) in enumerate(
            (stage, furthest)
            for stage in stages
            for furthest in figures.OPEN_STAGES
            if stage in ("Won", "Lost") or stages.index(furthest) >= stages.index(stage)
        )
    ]
    for deals in (every_kind, every_kind[::2], every_kind[::3], WORKED_EXAMPLE):
        steps = figures.funnel(deals, TODAY)
        for step, following in itertools.pairwise(steps):
            assert step["value"] == following["value"] + step["open"] + step["lost"]


@pytest.mark.parametrize(
    ("today", "first"),
    [
        (date(2026, 12, 18), date(2025, 12, 18)),
        (date(2028, 2, 29), date(2027, 2, 28)),
        (date(2027, 3, 1), date(2026, 3, 1)),
    ],
)
def test_the_first_day_that_counts_in_the_funnel(today, first):
    def counted(day):
        return figures.funnel([deal(created=datetime(day.year, day.month, day.day))], today)[0][
            "deals"
        ]

    assert counted(first) == 1
    assert counted(first - timedelta(days=1)) == 0


def test_months_run_from_eleven_months_ago_to_this_one():
    months = [month["month"] for month in figures.months([], TODAY)]
    assert months == [f"2026-{number:02}" for number in range(1, 13)]
    months = [month["month"] for month in figures.months([], date(2027, 3, 1))]
    assert (months[0], months[-1], len(months)) == ("2026-04", "2027-03", 12)


def test_revenue_and_deals_won_each_month():
    deals = [
        deal("Won", 700, close=TODAY),
        deal("Won", 50, close=date(2026, 12, 1)),
        deal("Won", 30, close=date(2026, 1, 1)),
        deal("Won", 999, close=date(2025, 12, 31)),
        deal("Lost", 999, close=TODAY),
        deal("New", 999, close=TODAY),
    ]
    months = figures.months(deals, TODAY)
    assert months[-1] == {"month": "2026-12", "revenue": 750, "deals": 2}
    assert months[0] == {"month": "2026-01", "revenue": 30, "deals": 1}
    assert all(month["revenue"] == month["deals"] == 0 for month in months[1:-1])


def test_late_deals_count_and_closed_ones_dont():
    deals = [
        deal("New", 100, close=TODAY - timedelta(days=30)),
        deal("Proposal", 200),
        deal("Won", 999, probability=100),
        deal("Lost", 999, probability=0),
    ]
    assert figures.open_pipeline(deals) == 300
    assert figures.expected_revenue(deals) == 150


# The board does the same sum. frontend/src/lib/figures.test.ts has the same values.
@pytest.mark.parametrize(
    ("deals", "expected"),
    [
        ([(5, 50)], 3),
        ([(1, 50), (1, 50)], 1),
        ([(1, 49)], 0),
        ([(3, 50)], 2),
        ([(33, 33), (33, 33), (33, 33)], 33),
        ([(1_000_000_000, 99), (1, 50)], 990_000_001),
        ([], 0),
    ],
)
def test_expected_revenue_rounds_once_with_halves_up(deals, expected):
    assert figures.expected_revenue([deal(value=v, probability=p) for v, p in deals]) == expected


def test_follow_ups_in_order():
    def activity(number, due, next_step=None, done=False):
        return {
            "id": number,
            "description": f"Description {number}",
            "follow_up_date": due,
            "next_step": next_step,
            "done": done,
            "about": {"id": number},
        }

    day = timedelta(days=1)
    found = figures.follow_ups(
        [
            activity(1, TODAY + 9 * day),
            activity(2, TODAY, "Send the quote"),
            activity(3, TODAY - 4 * day),
            activity(4, None),
            activity(5, TODAY - 9 * day),
            activity(6, TODAY - 5 * day, done=True),
            activity(7, TODAY + day),
        ]
    )
    assert [one["activity_id"] for one in found] == [5, 3, 2, 7, 1]
    assert found[1]["text"] == "Description 3"
    assert found[2] == {
        "activity_id": 2,
        "text": "Send the quote",
        "due": TODAY,
        "about": {"id": 2},
    }


def test_with_no_records_every_figure_is_zero():
    assert figures.open_pipeline([]) == figures.expected_revenue([]) == 0
    assert figures.follow_ups([]) == []
    assert {step["value"] for step in figures.funnel([], TODAY)} == {0}
    assert {month["revenue"] for month in figures.months([], TODAY)} == {0}
