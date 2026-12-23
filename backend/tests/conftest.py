import os
import socket

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg.conninfo import conninfo_to_dict

from backend import auth, settings
from backend.auth import Person
from backend.db import open_database
from backend.main import app
from backend.migrate import create_current

DANA = Person(id="dana", email="dana.reyes@example.com", name="Dana Reyes")
SAM = Person(id="sam", email="sam.ortiz@example.com", name="Sam Ortiz")


class Api:
    """Calls the API the way the browser does, and expects success unless told otherwise.

    It starts signed in as Local user, the stand-in, with no time zone, which the API reads as UTC.
    """

    def __init__(self, client: TestClient):
        self.client = client
        self.as_person(auth.LOCAL_USER)

    def as_person(self, person: Person) -> "Api":
        self.client.headers["Authorization"] = f"Bearer {auth.local_token(person)}"
        return self

    def signed_out(self) -> "Api":
        self.client.headers.pop("Authorization", None)
        return self

    def in_time_zone(self, zone: str) -> "Api":
        self.client.headers["X-Time-Zone"] = zone
        return self

    def call(
        self,
        method: str,
        path: str,
        body: dict | None = None,
        expect: int | None = None,
    ):
        response = self.client.request(method, f"/api/{path}", json=body)
        if expect is None:
            assert response.is_success, response.text
        else:
            assert response.status_code == expect, response.text
        return response.json() if response.content else None

    def get(self, path, **options):
        return self.call("GET", path, **options)

    def post(self, path, body, **options):
        return self.call("POST", path, body, **options)

    def patch(self, path, body, **options):
        return self.call("PATCH", path, body, **options)

    def delete(self, path, **options):
        return self.call("DELETE", path, **options)

    def refused(self, method, path, body) -> dict:
        return self.call(method, path, body, expect=422)["errors"]

    # Short ways to add a record with only what a test cares about.

    def organization(self, name="Vantry Logistics", **fields):
        return self.post("organizations", {"name": name, **fields})

    def contact(self, name="Joel Friedman", **fields):
        return self.post("contacts", {"name": name, **fields})

    def deal(self, name="Lighting controls", stage="New", **fields):
        body = {
            "name": name,
            "stage": stage,
            "value": 1000,
            "close_date": "2026-12-01",
            **fields,
        }
        return self.post("deals", body)

    def activity(self, description="Left a message", type="Call", **fields):
        body = {
            "type": type,
            "description": description,
            "happened_at": "2026-12-17T09:00",
            **fields,
        }
        return self.post("activities", body)


@pytest.fixture(autouse=True)
def no_supabase(monkeypatch):
    """Whatever the shell or .env holds, tests run locally."""
    for name in (*auth.SETTINGS, "RENDER", "RENDER_EXTERNAL_HOSTNAME", "ACCOUNTABLE_FRONTEND"):
        monkeypatch.delenv(name, raising=False)


@pytest.fixture(autouse=True, scope="session")
def no_network():
    """No test can reach the internet. For the whole session, so it's in place before any
    fixture, including the module-wide ones that pytest sets up before each test's own."""
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(socket, "create_connection", _refuse)
        patch.setattr(socket.socket, "connect", _refuse)
        # psycopg connects through libpq, in C, past Python's sockets, so it's guarded on its
        # own. SQLAlchemy calls psycopg.connect, which is Connection.connect.
        patch.setattr(psycopg, "connect", _postgres_on_this_computer(psycopg.Connection.connect))
        patch.setattr(psycopg.Connection, "connect", psycopg.connect)
        yield


def _refuse(*_, **__):
    raise OSError(OUTSIDE)


def _postgres_on_this_computer(connect):
    def guarded(conninfo: str = "", **kwargs):
        if not postgres_is_on_this_computer(conninfo, **kwargs):
            _refuse()
        return connect(conninfo, **kwargs)

    return guarded


OUTSIDE = "Tests don't connect to anything outside this computer"
# An empty host, or a folder, is a Unix socket on this computer.
LOCAL_HOSTS = {"", "localhost", "127.0.0.1", "::1"}


def postgres_is_on_this_computer(conninfo: str, **kwargs) -> bool:
    """Every host libpq could try is this computer's, from the address or its environment."""
    params = conninfo_to_dict(conninfo, **kwargs)
    if params.get("service") or os.environ.get("PGSERVICE"):
        return False  # A service is looked up in a file, and could point anywhere.
    given = [
        params.get("host") or os.environ.get("PGHOST", ""),
        params.get("hostaddr") or os.environ.get("PGHOSTADDR", ""),
    ]
    hosts = [host.strip() for value in given for host in str(value).split(",")]
    return all(host in LOCAL_HOSTS or host.startswith("/") for host in hosts)


@pytest.fixture
def clock(monkeypatch):
    """Sets the time in UTC. Friday, December 18, 2026 at 10:00 unless a test moves it."""

    def move(moment: str) -> None:
        monkeypatch.setenv("ACCOUNTABLE_NOW", moment)
        monkeypatch.setattr(settings, "_started", settings.time.monotonic())

    move("2026-12-18T10:00")
    return move


@pytest.fixture
def database(tmp_path, monkeypatch, clock):
    """A database that doesn't exist yet."""
    path = tmp_path / "accountable.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    return path


@pytest.fixture
def api(database):
    """The app with empty tables. It fills only a new database, so these stay empty."""
    engine = open_database(settings.sqlite_url(database))
    with engine.begin() as connection:
        create_current(connection)
    engine.dispose()
    with TestClient(app, base_url="http://localhost") as client:
        yield Api(client)
