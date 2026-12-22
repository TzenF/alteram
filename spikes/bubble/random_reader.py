"""How often does "What you hardly read" accuse a reader who picks articles at random?

Such a reader avoids nothing, so every accusation is false. available.csv counts the real articles by place
and topics, without any title. Run it: `make random-reader` (ARGS=--export counts them again in the database).
"""

import csv
import os
import random
import sys
from collections import Counter, defaultdict
from pathlib import Path

from app.domain.bubble import compare
from app.domain.recommendations import blind_spots, group_countries, topics

AVAILABLE = Path(__file__).parent / "available.csv"
READINGS = (20, 30, 50, 100, 200)
DRAWS = 2000

Article = tuple[str, tuple[str, ...]]  # place, topics


def export() -> None:
    """Write the number of articles of each place and set of topics; the database is only read."""
    import psycopg
    from psycopg.rows import dict_row

    from app.adapters.recommendations import outlets_per_country

    with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as conn:
        conn.read_only = True
        outlets = outlets_per_country(conn)
        found = conn.execute(
            """
            SELECT s.country::text AS country, coalesce(c.topics, '{}') AS topics, count(*) AS articles
              FROM article a JOIN source s ON s.id = a.source_id
              LEFT JOIN (SELECT id, event_categories(id) AS topics FROM event) c ON c.id = a.event_id
             WHERE s.active GROUP BY 1, 2
            """
        ).fetchall()
    counts: Counter[tuple[str, str]] = Counter()
    for row in found:
        (place,) = group_countries({row["country"]: 1}, outlets)
        counts[place, " ".join(sorted(row["topics"]))] += row["articles"]
    with AVAILABLE.open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(("place", "topics", "articles"))
        writer.writerows((*key, n) for key, n in sorted(counts.items()))


def profile(articles: list[Article], weights: list[int]) -> tuple[dict[str, float], dict[str, float]]:
    """Count articles by place and by topic; an article with two topics counts half for each."""
    places: dict[str, float] = defaultdict(float)
    by_topic: dict[str, float] = defaultdict(float)
    for (place, names), weight in zip(articles, weights, strict=True):
        places[place] += weight
        for name in names or ("none",):
            by_topic[name] += weight / max(len(names), 1)
    return places, by_topic


def main() -> None:
    """Print the share of random readers told that they hardly read something."""
    if "--export" in sys.argv:
        export()
    with AVAILABLE.open(newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    articles = [(row["place"], tuple(row["topics"].split())) for row in rows]
    weights = [int(row["articles"]) for row in rows]
    all_places, all_topics = profile(articles, weights)
    draw = random.Random(7)
    print(f"{sum(weights)} articles, {DRAWS} random readers per line")
    for n in READINGS:
        accused = 0
        for _ in range(DRAWS):
            places, by_topic = profile(draw.choices(articles, weights, k=n), [1] * n)
            shares = {
                "category": topics(compare(by_topic, all_topics), set()),
                "country": compare(places, all_places),
            }
            accused += bool(blind_spots(shares, 1))
        print(f"  {n:>3} readings: {accused / DRAWS:.1%} wrongly told they hardly read something")


if __name__ == "__main__":
    main()
