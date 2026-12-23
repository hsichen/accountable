"""Puts the sample data back. This erases every change, without asking: npm run seed

It works only on the local SQLite file. On Postgres it refuses, so nobody wipes the team's data.
"""

import sys

from backend import settings
from backend.db import open_database
from backend.migrate import bring_up_to_date, fill

REFUSED = (
    "npm run seed resets only the local SQLite file. DATABASE_URL points at Postgres, "
    "which is the team's shared data, so nothing was changed."
)


def main() -> None:
    url = settings.database_url()
    # Checked before anything connects, so a Postgres address is never touched.
    if settings.is_postgres(url):
        sys.exit(REFUSED)
    engine = open_database(url)
    with engine.begin() as connection:
        bring_up_to_date(connection)
        fill(connection)
    engine.dispose()
    print("The sample data is back.")


if __name__ == "__main__":
    main()
