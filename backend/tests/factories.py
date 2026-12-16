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


# Fake embedder: the topic word in the title decides the direction of the vector.
TOPICS = {"Syria": axis(0), "Syrie": axis(0, 0.2), "PSG": axis(1), "Kolinka": axis(2)}


def fake_embed(texts: list[str]) -> list[list[float]]:
    """Embed each text along the axis of the first topic word it contains."""
    return [next(v for word, v in TOPICS.items() if word in text) for text in texts]


def add_source(
    conn: psycopg.Connection, name: str, language: str = "en", country: str = "FR", url: str | None = None
) -> None:
    """Insert one source."""
    row = {
        "name": name,
        "feed_url": url or f"https://{name}.test/rss",
        "country": country,
        "language": language,
        "media_type": "newspaper",
    }
    source_repo.upsert_sources(conn, [row])


def add_article(conn: psycopg.Connection, source: str, title: str, hours_ago: float) -> None:
    """Insert one article for a source, published some hours before NOW."""
    source_id = conn.execute("SELECT id, language FROM source WHERE name = %s", (source,)).fetchone()
    published = NOW - timedelta(hours=hours_ago)
    slug = f"{title}-{hours_ago}".replace(" ", "-")
    url = f"https://{source}.test/{slug}"
    article = ParsedArticle(url=url, title=title, excerpt="", published_at=published)
    article_repo.insert_articles(conn, source_id["id"], source_id["language"], [article])
    conn.execute("UPDATE article SET first_seen_at = %s WHERE title = %s", (published, title))
    conn.commit()
