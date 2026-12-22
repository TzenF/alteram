"""Draws the cards to label from the development database, and writes them to data/cards.json.

A card is one article drawn at random, up to 4 other articles of its event, and the closest article of 4 other
events. The database is only read. The draw is fixed: the same database gives the same cards.
"""

import json
import os
import random
import sys
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

CARDS = Path(__file__).parent / "data" / "cards.json"
MODEL = "bge-m3"
SEED = "alteram-1"
# The thresholds of the grouping were chosen on articles of 16 to 18 December: the last period never served.
PERIODS = {"tune": ("2026-12-17", "2026-12-20"), "final": ("2026-12-20", "2026-12-23")}
CARDS_PER_STRATUM = {"front": 12, "rest": 8}  # events with 5 outlets or more, then the smaller ones

_ARTICLES = """
CREATE TEMP TABLE art AS
SELECT a.id, a.url, a.title, a.excerpt, s.name AS outlet, a.event_id, a.source_id, ae.embedding,
       article_time(a.published_at, a.first_seen_at) AS at
  FROM article a
  JOIN source s ON s.id = a.source_id
  JOIN article_embedding ae ON ae.article_id = a.id AND ae.model = %(model)s
 WHERE a.event_id IS NOT NULL;
CREATE TEMP TABLE ev AS
SELECT event_id, count(*) AS size, count(DISTINCT source_id) AS outlets,
       -- Average similarity between two articles: the vectors have length 1.
       CASE WHEN count(*) > 1
            THEN (-(avg(embedding) <#> avg(embedding)) * count(*) - 1) / (count(*) - 1) END AS similarity
  FROM art GROUP BY event_id;
"""

_SEEDS = """
SELECT * FROM (
    SELECT art.id, url, title, excerpt, outlet, at, event_id, size, similarity,
           CASE WHEN outlets >= 5 THEN 'front' ELSE 'rest' END AS stratum,
           count(*) OVER w AS stratum_articles,
           row_number() OVER (w ORDER BY md5(art.id::text || %(seed)s)) AS rank
      FROM art JOIN ev USING (event_id)
     WHERE at >= %(start)s::date AND at < %(end)s::date
    WINDOW w AS (PARTITION BY outlets >= 5)
) drawn ORDER BY stratum, rank
"""

_MEMBERS = """
SELECT o.id, o.url, o.title, o.excerpt, o.outlet, o.at, 1 AS in_event, ev.size,
       1 - (o.embedding <=> a.embedding) AS similarity
  FROM art a JOIN art o ON o.event_id = a.event_id AND o.id <> a.id JOIN ev ON ev.event_id = o.event_id
 WHERE a.id = %(id)s ORDER BY md5(o.id::text || %(seed)s) LIMIT 4
"""

_OUTSIDE = """
SELECT * FROM (
    SELECT DISTINCT ON (o.event_id) o.id, o.url, o.title, o.excerpt, o.outlet, o.at, 0 AS in_event, ev.size,
           1 - (o.embedding <=> a.embedding) AS similarity
      FROM art a JOIN art o ON o.event_id <> a.event_id
       AND o.at BETWEEN a.at - interval '72 hours' AND a.at + interval '72 hours'
      JOIN ev ON ev.event_id = o.event_id
     WHERE a.id = %(id)s ORDER BY o.event_id, o.embedding <=> a.embedding
) closest ORDER BY similarity DESC LIMIT 4
"""


def draw(conn: psycopg.Connection) -> list[dict]:
    """Return the cards of both periods, in a mixed order."""
    for statement in _ARTICLES.split(";\n"):
        if statement.strip():
            conn.execute(statement, {"model": MODEL})
    shuffle = random.Random(SEED)
    cards = []
    for period, (start, end) in PERIODS.items():
        seeds = conn.execute(_SEEDS, {"seed": SEED, "start": start, "end": end}).fetchall()
        for seed in seeds:
            if seed["rank"] > CARDS_PER_STRATUM[seed["stratum"]]:
                continue
            others = [
                *conn.execute(_MEMBERS, {"id": seed["id"], "seed": SEED}),
                *conn.execute(_OUTSIDE, {"id": seed["id"]}),
            ]
            shuffle.shuffle(others)  # the order must not tell which ones the application grouped
            cards.append({**seed, "period": period, "others": others})
    shuffle.shuffle(cards)
    return [{**card, "card": f"c{n:02}"} for n, card in enumerate(cards, start=1)]


def main() -> None:
    """Write the cards, unless some already exist: labels would no longer match them."""
    if CARDS.exists() and "--force" not in sys.argv:
        raise SystemExit(f"{CARDS} exists. Drawing again would not match the labels already given (--force).")
    with psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row) as conn:
        cards = draw(conn)
        conn.rollback()  # temporary tables only: nothing is kept
    CARDS.parent.mkdir(exist_ok=True)
    CARDS.write_text(json.dumps(cards, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    print(f"{len(cards)} cards, {sum(len(c['others']) for c in cards)} articles to judge: {CARDS}")


if __name__ == "__main__":
    main()
