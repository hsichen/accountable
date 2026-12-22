"""The dashboard's figures. No database here: each one takes the records and the day."""

from datetime import date

from backend.rules import OPEN_STAGES, is_open

STEPS = (*OPEN_STAGES, "Won")


def open_pipeline(deals: list[dict]) -> int:
    return sum(deal["value"] for deal in deals if is_open(deal["stage"]))


def expected_revenue(deals: list[dict]) -> int:
    """Value times probability, added up, then rounded once with half a dollar going up.

    The board does the same sum in frontend/src/lib/figures.ts, so the two must match.
    Whole numbers throughout, because round() sends halves to the nearest even number.
    """
    percents = sum(d["value"] * d["probability"] for d in deals if is_open(d["stage"]))
    return (percents + 50) // 100


def months(deals: list[dict], today: date) -> list[dict]:
    """Revenue and deals won in this calendar month and the 11 before it, oldest first."""
    this_month = today.year * 12 + today.month - 1
    names = [
        f"{month // 12}-{month % 12 + 1:02}" for month in range(this_month - 11, this_month + 1)
    ]
    won: dict[str, list[int]] = {name: [] for name in names}
    for deal in deals:
        name = f"{deal['close_date']:%Y-%m}"
        if deal["stage"] == "Won" and name in won:
            won[name].append(deal["value"])
    return [
        {"month": name, "revenue": sum(values), "deals": len(values)}
        for name, values in won.items()
    ]


def funnel(deals: list[dict], today: date) -> list[dict]:
    """The value and number of deals that got as far as each step.

    Each step's value is the next step's, plus what's still open there, plus what was lost there.
    """
    since = _a_year_before(today)
    counted = [deal for deal in deals if deal["created_at"].date() >= since]
    steps = []
    for place, step in enumerate(STEPS):
        reached = [deal for deal in counted if _steps_reached(deal) >= place]
        stopped = [d for d in counted if d["furthest_stage"] == step and d["stage"] != "Won"]
        steps.append(
            {
                "stage": step,
                "value": sum(deal["value"] for deal in reached),
                "deals": len(reached),
                "open": sum(deal["value"] for deal in stopped if is_open(deal["stage"])),
                "lost": sum(deal["value"] for deal in stopped if deal["stage"] == "Lost"),
            }
        )
    return steps


def follow_ups(activities: list[dict]) -> list[dict]:
    """Every follow-up not done: the oldest overdue first, then today's, then the soonest."""
    waiting = [one for one in activities if one["follow_up_date"] and not one["done"]]
    waiting.sort(key=lambda one: (one["follow_up_date"], one["id"]))
    return [
        {
            "activity_id": one["id"],
            "text": one["next_step"] or one["description"],
            "due": one["follow_up_date"],
            "about": one["about"],
        }
        for one in waiting
    ]


def _steps_reached(deal: dict) -> int:
    return STEPS.index("Won" if deal["stage"] == "Won" else deal["furthest_stage"])


def _a_year_before(day: date) -> date:
    try:
        return day.replace(year=day.year - 1)
    except ValueError:  # February 29
        return day.replace(year=day.year - 1, day=28)
