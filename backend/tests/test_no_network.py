"""conftest.py's network block: no test can reach anything outside this computer by accident."""

import socket

import psycopg
import pytest
from sqlalchemy import create_engine

from backend.tests.conftest import OUTSIDE, postgres_is_on_this_computer

ELSEWHERE = "postgresql://someone@db.example/postgres"


def test_a_connection_out_is_refused():
    with pytest.raises(OSError, match=OUTSIDE):
        socket.create_connection(("example.com", 443))


@pytest.mark.parametrize(
    "conninfo, given",
    [
        (ELSEWHERE, {}),
        ("host=db.example dbname=postgres", {}),
        ("dbname=postgres", {"host": "db.example"}),
        ("host=localhost,db.example", {}),  # libpq tries each host in turn.
        ("host=localhost hostaddr=203.0.113.5", {}),  # The address wins over the name.
        ("service=team", {}),
    ],
)
def test_a_postgres_elsewhere_is_refused_before_connecting(conninfo, given):
    with pytest.raises(OSError, match=OUTSIDE):
        psycopg.connect(conninfo, **given)
    with pytest.raises(OSError, match=OUTSIDE):
        psycopg.Connection.connect(conninfo, **given)


def test_a_postgres_named_by_the_environment_is_refused(monkeypatch):
    monkeypatch.setenv("PGHOST", "db.example")
    with pytest.raises(OSError, match=OUTSIDE):
        psycopg.connect("dbname=postgres")


def test_sqlalchemy_is_refused_too():
    engine = create_engine(ELSEWHERE.replace("postgresql", "postgresql+psycopg"))
    with pytest.raises(OSError, match=OUTSIDE):
        engine.connect()


@pytest.mark.parametrize(
    "conninfo",
    [
        "postgresql://postgres@localhost:55432/postgres",
        "postgresql://postgres@127.0.0.1/postgres",
        "host=/tmp dbname=postgres",  # A Unix socket.
        "dbname=postgres",  # No host is the Unix socket too.
    ],
)
def test_a_postgres_on_this_computer_is_allowed(monkeypatch, conninfo):
    for name in ("PGHOST", "PGHOSTADDR", "PGSERVICE"):
        monkeypatch.delenv(name, raising=False)
    assert postgres_is_on_this_computer(conninfo)
