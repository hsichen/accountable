"""The FastAPI app."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import inspect
from starlette.middleware.trustedhost import TrustedHostMiddleware

from backend import settings
from backend.db import open_database
from backend.db import organizations as organizations_table
from backend.routes import activities, contacts, dashboard, deals, organizations
from backend.rules import Refused
from backend.seed import fill


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.engine = open_database(settings.database_path())
    with app.state.engine.begin() as connection:
        # Only a new database is filled. One that's been emptied stays empty.
        if not inspect(connection).has_table(organizations_table.name):
            fill(connection)
    yield
    app.state.engine.dispose()


app = FastAPI(title="Accountable", lifespan=lifespan)
# There's no sign-in, so a website that points its own name at this computer is turned away.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])
for area in (organizations, contacts, deals, activities, dashboard):
    app.include_router(area.router)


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
