"""What happens to a deal when it's added or changes stage. No database here.

Dragging a card, editing a form and the deal page all go through change_deal.
"""

from collections.abc import Mapping
from datetime import date

OPEN_STAGES = ("New", "Qualified", "Proposal", "Negotiation")
CLOSED_STAGES = ("Won", "Lost")
STAGES = OPEN_STAGES + CLOSED_STAGES
STATUSES = ("Lead", "Qualified", "Customer")
ACTIVITY_TYPES = ("Note", "Call", "Email")

USUAL_PROBABILITY = {
    "New": 10,
    "Qualified": 25,
    "Proposal": 50,
    "Negotiation": 75,
    "Won": 100,
    "Lost": 0,
}


class Refused(Exception):
    """A request the rules don't allow, with a message for each field."""

    def __init__(self, **errors: str):
        super().__init__(errors)
        self.errors = errors


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_reopening(from_stage: str, to_stage: str) -> bool:
    return not is_open(from_stage) and is_open(to_stage)


def is_late(deal: dict, today: date) -> bool:
    return is_open(deal["stage"]) and deal["close_date"] < today


def can_undo(change: Mapping, deal: Mapping) -> bool:
    """Whether a deal's newest stage change can be undone: it kept what it replaced, and the
    deal hasn't been saved since. The save that made the change gave both the same time."""
    return change["from_probability"] is not None and change["changed_at"] == deal["updated_at"]


def start_deal(stage: str, probability: int | None, close_date: date | None, today: date) -> dict:
    """The rule-driven fields of a new deal."""
    if close_date is None:
        if is_open(stage):
            raise Refused(close_date="Choose a close date")
        close_date = today
    _check_closed(stage, probability, close_date, today)
    return {
        "stage": stage,
        "probability": USUAL_PROBABILITY[stage] if probability is None else probability,
        "close_date": close_date,
        "furthest_stage": stage if is_open(stage) else OPEN_STAGES[0],
    }


def change_deal(deal: dict, changes: dict, today: date) -> dict:
    """The rule-driven fields after a change. `changes` holds only what was asked for."""
    before, stage = deal["stage"], changes.get("stage", deal["stage"])
    _check_closed(stage, changes.get("probability"), changes.get("close_date"), today)

    if stage == before:
        return {
            "stage": stage,
            "probability": changes.get("probability", deal["probability"]),
            "close_date": changes.get("close_date", deal["close_date"]),
            "furthest_stage": deal["furthest_stage"],
        }

    if is_reopening(before, stage):
        if "close_date" not in changes:
            raise Refused(close_date="Choose a new expected close date")
        if changes["close_date"] < today:
            raise Refused(close_date="Choose today or a later date")
        usual_close = None
    else:
        usual_close = deal["close_date"] if is_open(stage) else today

    return {
        "stage": stage,
        "probability": changes.get("probability", USUAL_PROBABILITY[stage]),
        "close_date": changes.get("close_date", usual_close),
        "furthest_stage": _furthest(deal, stage),
    }


def _furthest(deal: dict, stage: str) -> str:
    if is_open(stage):
        return max(deal["furthest_stage"], stage, key=OPEN_STAGES.index)
    if stage == "Lost" and is_open(deal["stage"]):
        return deal["stage"]
    return deal["furthest_stage"]


def _check_closed(
    stage: str, probability: int | None, close_date: date | None, today: date
) -> None:
    if is_open(stage):
        return
    if close_date is not None and close_date > today:
        raise Refused(close_date="A closed deal's close date can't be in the future")
    if probability is not None and probability != USUAL_PROBABILITY[stage]:
        raise Refused(probability=f"A {stage.lower()} deal is always {USUAL_PROBABILITY[stage]}%")
