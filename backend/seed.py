"""Puts the sample data back. This erases every change, without asking: npm run seed"""

from sqlalchemy import Connection, delete, insert

from backend import settings
from backend.db import metadata, open_database
from backend.sample_data import sample_data


def fill(connection: Connection) -> None:
    """Replaces everything. The database file stays, so this works while the app is running."""
    metadata.create_all(connection)
    for table in reversed(metadata.sorted_tables):
        connection.execute(delete(table))
    for name, rows in sample_data(settings.today()).items():
        connection.execute(insert(metadata.tables[name]), rows)


def main() -> None:
    engine = open_database(settings.database_path())
    with engine.begin() as connection:
        fill(connection)
    engine.dispose()
    print("The sample data is back.")


if __name__ == "__main__":
    main()
