from fastapi import APIRouter
from sqlalchemy import select

from backend import figures, settings
from backend.db import Reading, activities, deals
from backend.timeline import list_activities, timeline

router = APIRouter(prefix="/api/dashboard")


@router.get("")
def dashboard(connection: Reading):
    today = settings.today()
    all_deals = [dict(row) for row in connection.execute(select(deals)).mappings()]
    waiting = list_activities(
        connection,
        activities.c.follow_up_date.is_not(None),
        activities.c.done.is_(False),
    )
    return {
        "open_pipeline": figures.open_pipeline(all_deals),
        "expected_revenue": figures.expected_revenue(all_deals),
        "months": figures.months(all_deals, today),
        "funnel": figures.funnel(all_deals, today),
        "follow_ups": figures.follow_ups(waiting),
        "recent": timeline(connection, limit=7),
    }
