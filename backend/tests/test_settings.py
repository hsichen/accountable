import time
from datetime import UTC, datetime, timedelta
from pathlib import Path

from backend import settings


def test_the_clock_starts_from_the_moment_tests_set_and_keeps_ticking(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_NOW", "2026-12-18T10:00")
    first = settings.now()
    time.sleep(0.02)
    assert first.date() == settings.today() == datetime(2026, 12, 18).date()
    assert timedelta(0) < settings.now() - first < timedelta(seconds=5)


def test_the_clock_is_utc_when_nothing_is_set(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_NOW", raising=False)
    utc = datetime.now(UTC).replace(tzinfo=None)
    assert abs(settings.now() - utc) < timedelta(seconds=5)


def test_the_database_path_can_be_moved(monkeypatch, tmp_path):
    monkeypatch.delenv("ACCOUNTABLE_DB", raising=False)
    root = Path(__file__).parents[2]
    assert settings.database_path() == root / "data" / "accountable.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "other.db"))
    assert settings.database_path() == tmp_path / "other.db"


def test_the_database_is_postgres_when_database_url_is_set(monkeypatch, tmp_path):
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "local.db"))
    assert settings.database_url() == settings.sqlite_url(tmp_path / "local.db")
    monkeypatch.setenv("DATABASE_URL", "postgresql://someone:secret@db.example:5432/postgres")
    url = settings.database_url()
    assert url.drivername == "postgresql+psycopg"
    assert (url.host, url.port, url.database) == ("db.example", 5432, "postgres")
    assert settings.is_postgres(url)


def test_a_time_zone_by_name_or_utc(monkeypatch):
    assert str(settings.zone_named("America/Los_Angeles")) == "America/Los_Angeles"
    for name in (None, "", "Not/AZone", "../../etc/passwd", "x" * 100):
        assert str(settings.zone_named(name)) == "UTC"
