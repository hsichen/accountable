"""Where the database is, and what time it is.

All code asks for the time here, never from datetime.now(), so tests can choose the day.
"""

import os
import time
from datetime import date, datetime, timedelta
from pathlib import Path

_started = time.monotonic()


def database_path() -> Path:
    default = Path(__file__).parent.parent / "data" / "accountable.db"
    return Path(os.environ.get("ACCOUNTABLE_DB") or default)


def now() -> datetime:
    """The time on this computer. Tests set ACCOUNTABLE_NOW, and the clock ticks on from there."""
    start = os.environ.get("ACCOUNTABLE_NOW")
    if start:
        return datetime.fromisoformat(start) + timedelta(seconds=time.monotonic() - _started)
    return datetime.now()


def today() -> date:
    return now().date()
