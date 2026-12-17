"""Write the active feeds as CSV on stdout, the format of db/seeds/feeds.csv.

Usage: python -m app.commands.export_feeds > db/seeds/feeds.csv
"""

import csv
import sys

from app.adapters.db import connect
from app.adapters.sources import export_feeds

COLUMNS = ["outlet", "feed_url", "country", "language", "media_type", "categories"]


def main() -> None:
    """Print every active feed of an active outlet as a CSV row."""
    with connect() as conn:
        rows = export_feeds(conn)
    writer = csv.DictWriter(sys.stdout, fieldnames=COLUMNS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)


if __name__ == "__main__":
    main()
