import pytest
from fastapi.testclient import TestClient

from backend import settings
from backend.db import metadata, open_database
from backend.main import app


class Api:
    """Calls the API the way the browser does, and expects success unless told otherwise."""

    def __init__(self, client: TestClient):
        self.client = client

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


@pytest.fixture
def clock(monkeypatch):
    """Sets the time. Friday, December 18, 2026 at 10:00 unless a test moves it."""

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
    engine = open_database(database)
    with engine.begin() as connection:
        metadata.create_all(connection)
    engine.dispose()
    with TestClient(app, base_url="http://localhost") as client:
        yield Api(client)
