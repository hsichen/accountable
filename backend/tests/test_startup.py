import os
import subprocess
import sys

import pytest
from fastapi.testclient import TestClient

from backend import settings
from backend.auth import SettingsProblem
from backend.main import app
from backend.tests.conftest import Api

KINDS = ("organizations", "contacts", "deals")


def names(api):
    return {kind: [record["name"] for record in api.get(kind)] for kind in KINDS}


def seed():
    """Runs the reset the way npm run seed does, as a separate program."""
    subprocess.run(
        [sys.executable, "-m", "backend.seed"],
        check=True,
        env=os.environ,
        capture_output=True,
    )


def test_a_new_database_is_filled_once_and_never_again(database):
    with TestClient(app, base_url="http://localhost") as client:
        api = Api(client)
        assert (
            len([deal for deal in api.get("deals") if deal["stage"] not in ("Won", "Lost")]) == 30
        )
        assert api.get("dashboard")["open_pipeline"] == 1_270_200
        for kind in KINDS:
            for record in api.get(kind):
                api.delete(f"{kind}/{record['id']}")
    with TestClient(app, base_url="http://localhost") as client:
        assert names(Api(client)) == {kind: [] for kind in KINDS}


def test_changes_are_still_there_after_a_restart(database):
    with TestClient(app, base_url="http://localhost") as client:
        Api(client).organization("Northside Clinic")
        before = names(Api(client))
    with TestClient(app, base_url="http://localhost") as client:
        assert names(Api(client)) == before
        assert "Northside Clinic" in before["organizations"]


def test_seeding_while_the_app_is_running_replaces_everything(database):
    with TestClient(app, base_url="http://localhost") as client:
        api = Api(client)
        fresh, dashboard = names(api), api.get("dashboard")
        api.organization("Northside Clinic")
        api.delete(f"deals/{api.get('deals')[0]['id']}")
        assert names(api) != fresh
        seed()
        assert names(api) == fresh
        assert api.get("dashboard") == dashboard
        assert api.organization("Northside Clinic")["name"] == "Northside Clinic"


def test_seeding_creates_a_database_that_isnt_there_yet(database):
    seed()
    with TestClient(app, base_url="http://localhost") as client:
        assert len(Api(client).get("organizations")) > 0


def test_only_this_computers_own_names_are_answered(api):
    """A website that points its own name at this computer is turned away."""
    for host in ("localhost:8280", "127.0.0.1:8280"):
        assert api.client.get("/api/contacts", headers={"Host": host}).status_code == 200
    for host in ("evil.example", "evil.example:8280", "localhost.evil.example"):
        assert api.client.get("/api/contacts", headers={"Host": host}).status_code == 400


def test_seeding_refuses_postgres_and_changes_nothing(database):
    environment = {**os.environ, "DATABASE_URL": "postgresql://someone@db.example/postgres"}
    result = subprocess.run(
        [sys.executable, "-m", "backend.seed"],
        check=False,
        env=environment,
        capture_output=True,
        text=True,
    )
    assert result.returncode != 0
    assert "resets only the local SQLite file" in result.stderr
    # Nothing was made locally either.
    assert not database.exists()


def test_some_of_the_settings_stops_the_app(database, monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://project.supabase.example")
    missing = "DATABASE_URL, SUPABASE_PUBLISHABLE_KEY"
    with (
        pytest.raises(SettingsProblem, match=missing),
        TestClient(app, base_url="http://localhost"),
    ):
        pass


def test_renders_own_address_is_answered_when_render_gives_it(monkeypatch):
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable.onrender.com")
    assert "accountable.onrender.com" in settings.allowed_hosts()
    monkeypatch.delenv("RENDER_EXTERNAL_HOSTNAME")
    assert settings.allowed_hosts() == ["localhost", "127.0.0.1"]
