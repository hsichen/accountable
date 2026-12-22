import os
import subprocess
import sys

from fastapi.testclient import TestClient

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
    """With no sign-in, a website that points its own name at this computer mustn't get the data."""
    for host in ("localhost:8280", "127.0.0.1:8280"):
        assert api.client.get("/api/contacts", headers={"Host": host}).status_code == 200
    for host in ("evil.example", "evil.example:8280", "localhost.evil.example"):
        assert api.client.get("/api/contacts", headers={"Host": host}).status_code == 400
