import time
from datetime import datetime, timedelta
from pathlib import Path

from backend import settings


def test_the_clock_starts_from_the_moment_tests_set_and_keeps_ticking(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_NOW", "2026-12-18T10:00")
    first = settings.now()
    time.sleep(0.02)
    assert first.date() == settings.today() == datetime(2026, 12, 18).date()
    assert timedelta(0) < settings.now() - first < timedelta(seconds=5)


def test_the_clock_is_the_computers_when_nothing_is_set(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_NOW", raising=False)
    assert abs(settings.now() - datetime.now()) < timedelta(seconds=5)


def test_the_database_path_can_be_moved(monkeypatch, tmp_path):
    monkeypatch.delenv("ACCOUNTABLE_DB", raising=False)
    root = Path(__file__).parents[2]
    assert settings.database_path() == root / "data" / "accountable.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "other.db"))
    assert settings.database_path() == tmp_path / "other.db"
