"""Helpers to build test data: sources, articles and a fake embedder."""

import math
from datetime import UTC, datetime, timedelta

import psycopg

from app.adapters import articles as article_repo
from app.adapters import sources as source_repo
from app.domain.article import ParsedArticle

DIM = 1024
# Relative to the real clock, because the API selects "recent" events with now().
NOW = datetime.now(UTC).replace(microsecond=0)


def axis(index: int, wobble: float = 0.0) -> list[float]:
    """Return a unit vector along one axis, optionally tilted a little towards the last axis."""
    vector = [0.0] * DIM
    vector[index] = 1.0
    vector[-1] = wobble
    norm = math.sqrt(1 + wobble**2)
    return [v / norm for v in vector]


def blend(*parts: tuple[int, float]) -> list[float]:
    """Return a unit vector mixing several axes, given as (axis, weight) pairs."""
    vector = [0.0] * DIM
    for index, weight in parts:
        vector[index] = weight
    norm = math.sqrt(sum(v**2 for v in vector))
    return [v / norm for v in vector]


# Fake embedder: the topic word in the title decides the direction of the vector.
TOPICS = {"Syria": axis(0), "Syrie": axis(0, 0.2), "PSG": axis(1), "Kolinka": axis(2), "iPhone": axis(3)}


def fake_embed(texts: list[str]) -> list[list[float]]:
    """Embed each text along the axis of the first topic word it contains."""
    return [next(v for word, v in TOPICS.items() if word in text) for text in texts]


def feed_url(source: str, section: str = "rss") -> str:
    """Return the test URL of one of an outlet's feeds."""
    return f"https://{source}.test/{section}"


def add_source(
    conn: psycopg.Connection,
    name: str,
    language: str = "en",
    country: str = "FR",
    categories: str = "general",
    section: str = "rss",
) -> None:
    """Insert one outlet with one feed (or add a feed to an existing outlet), in the given categories."""
    row = {
        "outlet": name,
        "feed_url": feed_url(name, section),
        "country": country,
        "language": language,
        "media_type": "newspaper",
        "categories": categories,
    }
    source_repo.upsert_feeds(conn, [row])


def feed(conn: psycopg.Connection, source: str, section: str = "rss") -> source_repo.Feed:
    """Return one of an outlet's feeds."""
    row = conn.execute(
        """
        SELECT f.id, f.source_id, s.name, f.url, f.language, f.etag, f.last_modified
          FROM feed f JOIN source s ON s.id = f.source_id
         WHERE f.url = %(url)s
        """,
        {"url": feed_url(source, section)},
    ).fetchone()
    return source_repo.Feed(**row)


def add_article(
    conn: psycopg.Connection, source: str, title: str, hours_ago: float, section: str = "rss"
) -> None:
    """Insert one article listed by one of an outlet's feeds, published some hours before NOW."""
    published = NOW - timedelta(hours=hours_ago)
    slug = f"{title}-{hours_ago}".replace(" ", "-")
    url = f"https://{source}.test/{slug}"
    article = ParsedArticle(url=url, title=title, excerpt="", published_at=published)
    article_repo.insert_articles(conn, feed(conn, source, section), [article])
    conn.execute("UPDATE article SET first_seen_at = %s WHERE title = %s", (published, title))
    conn.commit()
