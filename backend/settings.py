"""Where the database is, what time it is, and the viewer's time zone.

All code asks for the time here, never from datetime.now(), so tests can choose the day. Times are
kept in UTC, with no zone attached. They're turned into the viewer's local time only on the way
in and out of the API, and "today" is the viewer's date.
"""

import os
import time
from collections.abc import Generator
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy.engine import URL, make_url

_started = time.monotonic()
_root = Path(__file__).parent.parent

_UTC = ZoneInfo("UTC")
# The zone of the person whose request this is, set for each request in main.py. None is UTC.
_viewer_zone: ContextVar[ZoneInfo | None] = ContextVar("viewer_zone", default=None)


def database_path() -> Path:
    default = _root / "data" / "accountable.db"
    return Path(os.environ.get("ACCOUNTABLE_DB") or default)


def sqlite_url(path: Path) -> URL:
    return URL.create("sqlite", database=str(path))


def database_url() -> URL:
    """Postgres when DATABASE_URL is set, otherwise the SQLite file."""
    address = os.environ.get("DATABASE_URL")
    if not address:
        return sqlite_url(database_path())
    url = make_url(address)
    # Supabase gives a plain postgresql:// address, and psycopg 3 is the driver installed.
    if url.drivername in ("postgres", "postgresql"):
        url = url.set(drivername="postgresql+psycopg")
    return url


def is_postgres(url: URL) -> bool:
    return url.get_backend_name() == "postgresql"


def frontend_folder() -> Path:
    """The built frontend, which the API serves when it's there."""
    return Path(os.environ.get("ACCOUNTABLE_FRONTEND") or _root / "frontend" / "dist")


def allowed_hosts() -> list[str]:
    hosts = ["localhost", "127.0.0.1"]
    if render := os.environ.get("RENDER_EXTERNAL_HOSTNAME"):
        hosts.append(render)
    return hosts


def now() -> datetime:
    """The time in UTC. Tests set ACCOUNTABLE_NOW, a UTC moment, and the clock ticks on from it."""
    start = os.environ.get("ACCOUNTABLE_NOW")
    if start:
        return datetime.fromisoformat(start) + timedelta(seconds=time.monotonic() - _started)
    return datetime.now(UTC).replace(tzinfo=None)


def zone_named(name: str | None) -> ZoneInfo:
    """The zone with this name, such as America/Los_Angeles, or UTC for anything unknown."""
    if name and len(name) <= 64:
        try:
            return ZoneInfo(name)
        except (ZoneInfoNotFoundError, ValueError):
            pass
    return _UTC


@contextmanager
def viewer_in(zone: ZoneInfo) -> Generator[None]:
    token = _viewer_zone.set(zone)
    try:
        yield
    finally:
        _viewer_zone.reset(token)


def in_zone(moment: datetime, zone: ZoneInfo) -> datetime:
    """A UTC time as the clock in that zone shows it."""
    return moment.replace(tzinfo=UTC).astimezone(zone).replace(tzinfo=None)


def from_zone(moment: datetime, zone: ZoneInfo) -> datetime:
    """A time on the clock in that zone, in UTC."""
    return moment.replace(tzinfo=zone).astimezone(UTC).replace(tzinfo=None)


def _viewer() -> ZoneInfo:
    return _viewer_zone.get() or _UTC


def to_viewer(moment: datetime) -> datetime:
    return in_zone(moment, _viewer())


def from_viewer(moment: datetime) -> datetime:
    return from_zone(moment, _viewer())


def today() -> date:
    """Today for the viewer, which can differ from today in UTC."""
    return to_viewer(now()).date()
