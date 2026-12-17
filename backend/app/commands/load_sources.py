"""Load or update outlets, feeds and categories from a CSV on stdin.

Usage: python -m app.commands.load_sources < db/seeds/feeds.csv
"""

import csv
import sys

from app.adapters.db import connect
from app.adapters.sources import upsert_feeds


def main() -> None:
    """Read the CSV from stdin and upsert every row as a feed of its outlet."""
    rows = list(csv.DictReader(sys.stdin))
    with connect() as conn:
        print(f"{upsert_feeds(conn, rows)} feeds loaded")


if __name__ == "__main__":
    main()
