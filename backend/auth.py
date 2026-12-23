"""Who is signed in: checks the token on every request and takes the person from it.

With the three Supabase settings, a token is a Supabase one, checked against the project's
published keys. With none of them, Accountable runs on this computer only, and the token is one
it signed itself for the stand-in Local user. Any other mix is refused at start-up.
"""

import os
import secrets
from dataclasses import dataclass
from functools import cache
from pathlib import Path
from typing import Annotated, Any, Literal

import jwt
from fastapi import Depends, HTTPException, Request
from sqlalchemy import Connection, insert, select, update

from backend import settings
from backend.db import Writing, users

SETTINGS = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")
AUDIENCE = "authenticated"  # What Supabase puts in a signed-in person's token.
LOCAL_ISSUER = "accountable-local"
SIGN_IN_AGAIN = "Sign in to carry on"


class SettingsProblem(Exception):
    """The settings can't work together, so the app doesn't start."""


@dataclass(frozen=True)
class SignIn:
    mode: Literal["local", "supabase"]
    supabase_url: str = ""
    publishable_key: str = ""


@dataclass(frozen=True)
class Person:
    id: str
    email: str
    name: str


LOCAL_USER = Person(id="local", email="local@example.com", name="Local user")


def read_settings() -> SignIn:
    """All three settings is Supabase, none is local, and anything in between is refused."""
    given = {name: os.environ.get(name, "").strip() for name in SETTINGS}
    missing = [name for name, value in given.items() if not value]
    if len(missing) == len(SETTINGS):
        # Render sets RENDER on every service, so a deploy with the settings left blank stops
        # here rather than letting anyone on the internet sign in as Local user.
        if os.environ.get("RENDER"):
            raise SettingsProblem(
                f"Accountable on Render needs all three Supabase settings: {', '.join(SETTINGS)}"
            )
        return SignIn("local")
    if missing:
        raise SettingsProblem(
            f"Accountable needs all three Supabase settings or none of them. Missing: "
            f"{', '.join(missing)}"
        )
    if not settings.is_postgres(settings.database_url()):
        raise SettingsProblem("DATABASE_URL must be a Postgres address, starting postgresql://")
    return SignIn(
        "supabase",
        supabase_url=given["SUPABASE_URL"].rstrip("/"),
        publishable_key=given["SUPABASE_PUBLISHABLE_KEY"],
    )


def _local_secret() -> str:
    """Made once and kept beside the local database, so a sign-in lasts across restarts."""
    path: Path = settings.database_path().parent / "local-secret"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(secrets.token_hex(32))
    return path.read_text().strip()


def local_token(person: Person = LOCAL_USER) -> str:
    claims = {
        "sub": person.id,
        "email": person.email,
        "user_metadata": {"display_name": person.name},
        "aud": AUDIENCE,
        "iss": LOCAL_ISSUER,
    }
    return jwt.encode(claims, _local_secret(), algorithm="HS256")


@cache
def _published_keys(supabase_url: str) -> jwt.PyJWKClient:
    # Fetched the first time they're needed, then kept.
    return jwt.PyJWKClient(f"{supabase_url}/auth/v1/.well-known/jwks.json", cache_keys=True)


def _supabase_key(supabase_url: str, token: str) -> Any:
    """The published key the token says it was signed with. Tests replace this."""
    try:
        return _published_keys(supabase_url).get_signing_key_from_jwt(token).key
    except jwt.PyJWKClientConnectionError:
        raise HTTPException(503, "Accountable can't reach its sign-in service") from None


def check_token(token: str, sign_in: SignIn) -> dict:
    """The token's claims, or jwt.InvalidTokenError when it can't be trusted."""
    if sign_in.mode == "local":
        return jwt.decode(
            token,
            _local_secret(),
            algorithms=["HS256"],
            audience=AUDIENCE,
            issuer=LOCAL_ISSUER,
            options={"require": ["sub"]},
        )
    return jwt.decode(
        token,
        _supabase_key(sign_in.supabase_url, token),
        # Only the kinds of key Supabase publishes. A shared-secret token is never accepted here.
        algorithms=["ES256", "RS256"],
        audience=AUDIENCE,
        issuer=f"{sign_in.supabase_url}/auth/v1",
        options={"require": ["sub", "exp"]},
    )


def person_from(claims: dict) -> Person:
    email = str(claims.get("email") or "")
    about = claims.get("user_metadata")
    about = about if isinstance(about, dict) else {}
    for key in ("display_name", "full_name", "name"):
        name = about.get(key)
        if isinstance(name, str) and name.strip():
            return Person(str(claims["sub"]), email, name.strip())
    return Person(str(claims["sub"]), email, email.split("@")[0] or "Someone")


def _refused() -> HTTPException:
    return HTTPException(401, SIGN_IN_AGAIN, headers={"WWW-Authenticate": "Bearer"})


def signed_in(request: Request) -> Person:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise _refused()
    try:
        claims = check_token(token.strip(), request.app.state.sign_in)
    except (jwt.InvalidTokenError, jwt.PyJWKClientError):
        raise _refused() from None
    return person_from(claims)


def remember(connection: Connection, person: Person) -> None:
    """Keeps the person's row current, writing only when it's new or has changed."""
    row = connection.execute(select(users).where(users.c.id == person.id)).mappings().first()
    fields = {"email": person.email, "name": person.name}
    if row is None:
        connection.execute(insert(users).values(id=person.id, **fields))
    elif {"email": row["email"], "name": row["name"]} != fields:
        connection.execute(update(users).where(users.c.id == person.id).values(fields))


def _author(connection: Writing, person: Annotated[Person, Depends(signed_in)]) -> Person:
    # The same connection as the route's own, since FastAPI shares a dependency within a request.
    remember(connection, person)
    return person


SignedIn = Annotated[Person, Depends(signed_in)]
# The person making a change, with their row in users kept current so their name can be shown.
Author = Annotated[Person, Depends(_author)]
