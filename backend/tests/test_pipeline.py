import asyncio
import math
from datetime import UTC, datetime, timedelta

import httpx
import psycopg
import pytest

from app.adapters import articles as article_repo
from app.adapters import sources as source_repo
from app.domain.article import ParsedArticle
from app.services.pipeline import cluster_pending, embed_pending, fetch_due_sources

DIM = 1024
NOW = datetime(2026, 12, 16, 12, tzinfo=UTC)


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


def add_source(conn: psycopg.Connection, name: str, language: str = "en", url: str | None = None) -> None:
    """Insert one source."""
    source_repo.upsert_sources(
        conn,
        [
            {
                "name": name,
                "feed_url": url or f"https://{name}.test/rss",
                "country": "FR",
                "language": language,
                "media_type": "newspaper",
            }
        ],
    )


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


def events(conn: psycopg.Connection) -> list[set[str]]:
    """Return each event as the set of its article titles."""
    rows = conn.execute(
        "SELECT event_id, array_agg(title) AS titles FROM article GROUP BY event_id ORDER BY min(title)"
    ).fetchall()
    return [set(row["titles"]) for row in rows]


def rss(*titles: str) -> bytes:
    """Build a small RSS document with one item per title."""
    items = "".join(
        f"<item><title>{t}</title><link>https://feed.test/{i}</link></item>" for i, t in enumerate(titles)
    )
    return f'<?xml version="1.0"?><rss version="2.0"><channel>{items}</channel></rss>'.encode()


def run_fetch(conn: psycopg.Connection, handler) -> object:
    """Run one fetch round against a mocked network."""

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await fetch_due_sources(conn, client)

    return asyncio.run(run())


def test_fetch_stores_new_articles_once(conn):
    add_source(conn, "alpha")
    first = run_fetch(conn, lambda request: httpx.Response(200, content=rss("Syria one", "PSG two")))
    assert (first.fetched, first.new_articles) == (1, 2)

    conn.execute("UPDATE source SET last_fetched_at = NULL")
    second = run_fetch(conn, lambda request: httpx.Response(200, content=rss("Syria one", "PSG two")))
    assert second.new_articles == 0
    assert conn.execute("SELECT count(*) AS n FROM article").fetchone()["n"] == 2


def test_fetch_skips_sources_fetched_recently(conn):
    add_source(conn, "alpha")
    run_fetch(conn, lambda request: httpx.Response(200, content=rss("Syria one")))
    summary = run_fetch(conn, lambda request: pytest.fail("a recently fetched source was fetched again"))
    assert summary.fetched == summary.failed == 0


def test_failed_fetch_records_error_and_keeps_validators(conn):
    add_source(conn, "alpha")
    conn.execute("UPDATE source SET etag = '\"v1\"'")
    summary = run_fetch(conn, lambda request: httpx.Response(503))
    row = conn.execute("SELECT etag, last_error, last_fetched_at FROM source").fetchone()
    assert summary.failed == 1
    assert row["etag"] == '"v1"' and "503" in row["last_error"] and row["last_fetched_at"]


def test_articles_on_the_same_story_join_one_event_across_languages(conn):
    add_source(conn, "bbc")
    add_source(conn, "rfi", language="fr")
    add_article(conn, "bbc", "Syria: peacekeepers killed", hours_ago=5)
    add_article(conn, "rfi", "Syrie : deux casques bleus tués", hours_ago=4)
    add_article(conn, "bbc", "PSG win the cup", hours_ago=3)
    add_article(conn, "rfi", "Hommage à Ginette Kolinka", hours_ago=2)

    assert embed_pending(conn, fake_embed) == 4
    assert cluster_pending(conn) == 4
    assert events(conn) == [
        {"Hommage à Ginette Kolinka"},
        {"PSG win the cup"},
        {"Syria: peacekeepers killed", "Syrie : deux casques bleus tués"},
    ]


def test_a_story_returning_after_the_window_starts_a_new_event(conn):
    add_source(conn, "bbc")
    add_article(conn, "bbc", "Syria in March", hours_ago=200)
    add_article(conn, "bbc", "Syria today", hours_ago=1)
    embed_pending(conn, fake_embed)
    cluster_pending(conn)
    assert len(events(conn)) == 2


def test_pending_work_is_not_redone(conn):
    add_source(conn, "bbc")
    add_article(conn, "bbc", "Syria: peacekeepers killed", hours_ago=1)
    embed_pending(conn, fake_embed)
    cluster_pending(conn)
    assert embed_pending(conn, lambda texts: pytest.fail("embedded twice")) == 0
    assert cluster_pending(conn) == 0


def test_attaching_an_article_without_embedding_fails(conn):
    add_source(conn, "bbc")
    add_article(conn, "bbc", "Syria: peacekeepers killed", hours_ago=1)
    article_id = conn.execute("SELECT id FROM article").fetchone()["id"]
    with pytest.raises(psycopg.errors.RaiseException):
        article_repo.attach_to_event(conn, article_id, "bge-m3", 0.7, timedelta(hours=72))
