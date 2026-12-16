"""Load or update sources from a CSV on stdin (python -m app.commands.load_sources < db/seeds/sources.csv)."""

import csv
import sys

from app.adapters.db import connect
from app.adapters.sources import upsert_sources


def main() -> None:
    """Read the CSV from stdin and upsert every row as a source."""
    rows = list(csv.DictReader(sys.stdin))
    with connect() as conn:
        print(f"{upsert_sources(conn, rows)} sources loaded")


if __name__ == "__main__":
    main()
