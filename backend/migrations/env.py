"""Runs the migrations on the connection backend/migrate.py hands over, inside its transaction."""

from alembic import context

from backend.db import metadata

connection = context.config.attributes["connection"]
# Batch mode rebuilds a table to change it, because SQLite can't alter most things in place.
context.configure(connection=connection, target_metadata=metadata, render_as_batch=True)
with context.begin_transaction():
    context.run_migrations()
