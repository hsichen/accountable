import re
import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec

from backend import auth
from backend.auth import Person, SettingsProblem, SignIn
from backend.main import app
from backend.tests.conftest import DANA

SUPABASE_URL = "https://project.supabase.example"
SUPABASE = SignIn("supabase", supabase_url=SUPABASE_URL, publishable_key="sb_publishable_test")
POSTGRES = "postgresql://someone@db.example/postgres"

# Signing keys are slow to make, so the tests share one.
KEY = ec.generate_private_key(ec.SECP256R1())
OTHER_KEY = ec.generate_private_key(ec.SECP256R1())


@pytest.fixture
def supabase(api, monkeypatch):
    """The app checking Supabase tokens, against KEY's public half as the published key."""
    monkeypatch.setattr(auth, "_supabase_key", lambda url, token: KEY.public_key())
    api.client.app.state.sign_in = SUPABASE
    return api


def supabase_token(key=KEY, **changes) -> str:
    claims = {
        "sub": "a1b2c3",
        "email": "dana.reyes@example.com",
        "user_metadata": {"display_name": "Dana Reyes"},
        "aud": "authenticated",
        "iss": f"{SUPABASE_URL}/auth/v1",
        "exp": int(time.time()) + 3600,
        **changes,
    }
    return jwt.encode(claims, key, algorithm="ES256")


def with_token(api, token: str):
    api.client.headers["Authorization"] = f"Bearer {token}"
    return api


# The settings


@pytest.mark.parametrize(
    "given, mode",
    [
        ({}, "local"),
        (
            {
                "DATABASE_URL": POSTGRES,
                "SUPABASE_URL": SUPABASE_URL,
                "SUPABASE_PUBLISHABLE_KEY": "k",
            },
            "supabase",
        ),
    ],
)
def test_all_three_settings_or_none(monkeypatch, given, mode):
    for name, value in given.items():
        monkeypatch.setenv(name, value)
    assert auth.read_settings().mode == mode


@pytest.mark.parametrize(
    "given",
    [
        {"DATABASE_URL": POSTGRES},
        {"SUPABASE_URL": SUPABASE_URL},
        {"SUPABASE_PUBLISHABLE_KEY": "k"},
        {"DATABASE_URL": POSTGRES, "SUPABASE_URL": SUPABASE_URL},
        {"SUPABASE_URL": SUPABASE_URL, "SUPABASE_PUBLISHABLE_KEY": "k"},
    ],
)
def test_some_of_the_settings_stops_the_app_and_says_what_is_missing(monkeypatch, given):
    for name, value in given.items():
        monkeypatch.setenv(name, value)
    with pytest.raises(SettingsProblem) as problem:
        auth.read_settings()
    for name in auth.SETTINGS:
        assert (name in str(problem.value)) == (name not in given)


def test_the_stand_in_is_never_used_with_a_postgres_database(monkeypatch):
    # The only way to have a Postgres database is all three settings, which is Supabase.
    monkeypatch.setenv("DATABASE_URL", POSTGRES)
    with pytest.raises(SettingsProblem):
        auth.read_settings()


def test_the_stand_in_is_never_used_on_render(monkeypatch):
    # Render's settings can be left blank in its dashboard, which would otherwise be local mode.
    monkeypatch.setenv("RENDER", "true")
    with pytest.raises(SettingsProblem) as problem:
        auth.read_settings()
    for name in auth.SETTINGS:
        assert name in str(problem.value)


def test_the_database_must_be_postgres(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "sqlite:///somewhere.db")
    monkeypatch.setenv("SUPABASE_URL", SUPABASE_URL)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "k")
    with pytest.raises(SettingsProblem, match="Postgres"):
        auth.read_settings()


# Every route needs a sign-in


OPEN = {"/api/config", "/api/local-sign-in"}


def every_api_route():
    """Read from the API's own description, so a new route can't be missed."""
    for path, methods in app.openapi()["paths"].items():
        if path not in OPEN:
            # Each id becomes 1. An id that doesn't exist would be a 404, so 401 has to come first.
            yield from ((method.upper(), re.sub(r"\{[^}]+\}", "1", path)) for method in methods)


def test_every_route_but_signing_in_refuses_without_a_sign_in(api):
    api.signed_out()
    routes = list(every_api_route())
    assert len(routes) >= 15
    for method, path in routes:
        response = api.client.request(method, path, json={})
        assert response.status_code == 401, (method, path, response.text)


@pytest.mark.parametrize(
    "header",
    ["", "Bearer", "Bearer ", "Basic abc", "Bearer not-a-token"],
)
def test_a_missing_or_broken_token_is_refused(api, header):
    api.client.headers["Authorization"] = header
    response = api.client.get("/api/deals")
    assert response.status_code == 401
    assert response.json() == {"detail": "Sign in to carry on"}


def test_nothing_is_written_without_a_sign_in(api):
    api.signed_out().call("POST", "organizations", {"name": "Sneaky"}, expect=401)
    api.as_person(DANA)
    assert api.get("organizations") == []


# Local sign-in


def test_config_says_how_to_sign_in(api):
    assert api.signed_out().get("config") == {"sign_in": "local"}


def test_config_gives_supabase_its_address_and_publishable_key(supabase):
    assert supabase.signed_out().get("config") == {
        "sign_in": "supabase",
        "supabase_url": SUPABASE_URL,
        "publishable_key": "sb_publishable_test",
    }


def test_the_local_sign_in_gives_a_token_for_local_user(api):
    token = api.signed_out().post("local-sign-in", None)["token"]
    with_token(api, token)
    assert api.get("me") == {"id": "local", "name": "Local user", "email": "local@example.com"}


def test_the_local_sign_in_is_not_there_with_supabase(supabase):
    supabase.signed_out().call("POST", "local-sign-in", None, expect=404)


def test_a_local_token_made_with_another_secret_is_refused(api):
    forged = jwt.encode(
        {"sub": "local", "aud": "authenticated", "iss": auth.LOCAL_ISSUER},
        "a guess at the secret, long enough to be one",
        "HS256",
    )
    with_token(api, forged).call("GET", "deals", expect=401)


def test_the_local_secret_lasts_across_restarts(api):
    token = auth.local_token()
    with_token(api, token)
    assert api.get("me")["name"] == "Local user"
    assert auth.local_token() == token


# Supabase sign-in


def test_a_supabase_token_is_accepted(supabase):
    with_token(supabase, supabase_token())
    assert supabase.get("me") == {
        "id": "a1b2c3",
        "name": "Dana Reyes",
        "email": "dana.reyes@example.com",
    }


@pytest.mark.parametrize(
    "changes",
    [
        {"exp": int(time.time()) - 60},
        {"aud": "anon"},
        {"iss": "https://someone-else.example/auth/v1"},
        {"exp": None},
    ],
    ids=["expired", "wrong audience", "wrong issuer", "no expiry"],
)
def test_a_supabase_token_that_cant_be_trusted_is_refused(supabase, changes):
    claims = {name: value for name, value in changes.items() if value is not None}
    token = supabase_token(**claims)
    if changes.get("exp", 0) is None:
        payload = jwt.decode(token, options={"verify_signature": False})
        del payload["exp"]
        token = jwt.encode(payload, KEY, algorithm="ES256")
    with_token(supabase, token).call("GET", "deals", expect=401)


def test_a_token_signed_with_another_key_is_refused(supabase):
    with_token(supabase, supabase_token(OTHER_KEY)).call("GET", "deals", expect=401)


def test_an_unsigned_token_is_refused(supabase):
    claims = jwt.decode(supabase_token(), options={"verify_signature": False})
    unsigned = jwt.encode(claims, key="", algorithm="none")
    with_token(supabase, unsigned).call("GET", "deals", expect=401)


def test_a_local_token_is_refused_with_supabase(supabase):
    with_token(supabase, auth.local_token()).call("GET", "deals", expect=401)


def test_a_supabase_token_is_refused_locally(api, monkeypatch):
    monkeypatch.setattr(auth, "_supabase_key", lambda url, token: KEY.public_key())
    with_token(api, supabase_token()).call("GET", "deals", expect=401)


def test_supabase_out_of_reach_is_not_a_sign_in_problem(supabase, monkeypatch):
    def unreachable(url, token):
        raise auth.HTTPException(503, "Accountable can't reach its sign-in service")

    monkeypatch.setattr(auth, "_supabase_key", unreachable)
    with_token(supabase, supabase_token()).call("GET", "deals", expect=503)


# Names


@pytest.mark.parametrize(
    "metadata, name",
    [
        ({"display_name": "Dana Reyes"}, "Dana Reyes"),
        ({"full_name": "Dana R"}, "Dana R"),
        ({"name": "Dana"}, "Dana"),
        ({"display_name": "  ", "full_name": "Dana R"}, "Dana R"),
        ({}, "dana.reyes"),
        (None, "dana.reyes"),
        ("not a dict", "dana.reyes"),
    ],
)
def test_a_persons_name(metadata, name):
    claims = {"sub": "x", "email": "dana.reyes@example.com", "user_metadata": metadata}
    assert auth.person_from(claims) == Person("x", "dana.reyes@example.com", name)


def test_a_person_with_no_name_or_email():
    assert auth.person_from({"sub": "x"}).name == "Someone"
