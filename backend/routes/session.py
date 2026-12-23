"""Signing in. config and local-sign-in are the only routes that need no sign-in."""

from fastapi import APIRouter, HTTPException, Request

from backend import auth
from backend.auth import Author

router = APIRouter(prefix="/api")


@router.get("/config")
def config(request: Request):
    """How the browser signs in. The publishable key is meant to be seen."""
    sign_in: auth.SignIn = request.app.state.sign_in
    if sign_in.mode == "local":
        return {"sign_in": "local"}
    return {
        "sign_in": "supabase",
        "supabase_url": sign_in.supabase_url,
        "publishable_key": sign_in.publishable_key,
    }


@router.post("/local-sign-in")
def local_sign_in(request: Request):
    if request.app.state.sign_in.mode != "local":
        raise HTTPException(404, "Not Found")
    return {"token": auth.local_token()}


@router.get("/me")
def me(person: Author):
    return {"id": person.id, "name": person.name, "email": person.email}
