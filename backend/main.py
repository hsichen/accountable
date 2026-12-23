"""The FastAPI app."""

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.types import ASGIApp, Receive, Scope, Send

from backend import auth, settings
from backend.db import open_database
from backend.migrate import prepare
from backend.routes import activities, contacts, dashboard, deals, organizations, session
from backend.rules import Refused


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Read before anything connects, so a bad mix of settings stops the app with a plain message.
    app.state.sign_in = auth.read_settings()
    app.state.engine = open_database(settings.database_url())
    prepare(app.state.engine)
    yield
    app.state.engine.dispose()


class ViewerTimeZone:
    """Reads the browser's time zone from X-Time-Zone, for the rest of the request.

    Plain ASGI middleware rather than Starlette's BaseHTTPMiddleware, so the zone is in the
    context that FastAPI copies into the thread each route runs in.
    """

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        headers = dict(scope["headers"])
        name = headers.get(b"x-time-zone", b"").decode("latin-1")
        with settings.viewer_in(settings.zone_named(name)):
            await self.app(scope, receive, send)


app = FastAPI(title="Accountable", lifespan=lifespan)
app.add_middleware(ViewerTimeZone)
# A website that points its own name at this computer is turned away.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.allowed_hosts())
app.include_router(session.router)
for area in (organizations, contacts, deals, activities, dashboard):
    app.include_router(area.router, dependencies=[Depends(auth.signed_in)])


@app.exception_handler(Refused)
async def refused(_: Request, problem: Refused):
    return JSONResponse({"errors": problem.errors}, status_code=422)


@app.exception_handler(RequestValidationError)
async def not_valid(_: Request, problem: RequestValidationError):
    """One plain message for each field, in the shape the forms expect."""
    errors: dict[str, str] = {}
    for error in problem.errors():
        where, *field = error["loc"]
        if where == "path":
            return JSONResponse({"detail": "This record no longer exists"}, status_code=404)
        readable = error["type"] == "refused"
        name = str(field[0]) if field and isinstance(field[0], str) else "form"
        errors.setdefault(name, error["msg"] if readable else "This couldn't be understood")
    return JSONResponse({"errors": errors}, status_code=422)


@app.get("/{address:path}", include_in_schema=False)
def built_app(address: str):
    """The built frontend: a file of its own, or index.html for any address the app handles."""
    folder = settings.frontend_folder().resolve()
    if address == "api" or address.startswith("api/") or not (folder / "index.html").exists():
        raise HTTPException(404, "Not Found")
    wanted = (folder / address).resolve()
    if address and wanted.is_relative_to(folder) and wanted.is_file():
        return FileResponse(wanted)
    return FileResponse(folder / "index.html")
