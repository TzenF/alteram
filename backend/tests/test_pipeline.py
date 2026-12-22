import asyncio
from datetime import timedelta

import httpx
import psycopg
import pytest

from app.adapters import articles as article_repo
from app.services.pipeline import cluster_pending, embed_pending, fetch_due_feeds
from tests.factories import add_article, add_source, blend, fake_embed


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
            return await fetch_due_feeds(conn, client)

    return asyncio.run(run())


def test_fetch_stores_new_articles_once(conn):
    add_source(conn, "alpha")
    first = run_fetch(conn, lambda request: httpx.Response(200, content=rss("Syria one", "PSG two")))
    assert (first.fetched, first.new_articles) == (1, 2)

    conn.execute("UPDATE feed SET last_fetched_at = NULL")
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
    conn.execute("UPDATE feed SET etag = '\"v1\"'")
    summary = run_fetch(conn, lambda request: httpx.Response(503))
    row = conn.execute("SELECT etag, last_error, last_fetched_at FROM feed").fetchone()
    assert summary.failed == 1
    assert row["etag"] == '"v1"' and "503" in row["last_error"] and row["last_fetched_at"]


def test_a_malformed_entry_does_not_stop_the_other_feeds(conn):
    add_source(conn, "alpha")
    add_source(conn, "beta")
    bad = rss("Syria one").replace(b"https://feed.test/0", b"https://[site_url]/0")

    def handler(request):
        content = bad if request.url.host == "alpha.test" else rss("PSG two")
        return httpx.Response(200, content=content)

    summary = run_fetch(conn, handler)
    assert (summary.fetched, summary.failed, summary.new_articles) == (1, 1, 1)
    # Both are marked as fetched: the broken feed waits for its turn instead of being asked every minute.
    assert conn.execute("SELECT count(*) AS n FROM feed WHERE last_fetched_at IS NULL").fetchone()["n"] == 0


def test_a_feed_that_cannot_be_stored_is_undone_and_does_not_stop_the_next(conn, monkeypatch):
    add_source(conn, "alpha")
    add_source(conn, "beta")
    insert = article_repo.insert_articles

    def insert_or_fail(conn, feed, articles):
        added = insert(conn, feed, articles)
        if feed.name == "alpha":
            conn.execute("SELECT 1 / 0")
        return added

    monkeypatch.setattr(article_repo, "insert_articles", insert_or_fail)

    def handler(request):
        name = request.url.host.split(".")[0]
        content = rss(f"Story of {name}").replace(b"feed.test", f"{name}.test".encode())
        return httpx.Response(200, content=content, headers={"ETag": '"new"'})

    summary = run_fetch(conn, handler)
    assert (summary.fetched, summary.failed, summary.new_articles) == (1, 1, 1)
    assert [row["title"] for row in conn.execute("SELECT title FROM article")] == ["Story of beta"]
    rows = conn.execute("SELECT s.name, f.* FROM feed f JOIN source s ON s.id = f.source_id").fetchall()
    alpha, beta = sorted(rows, key=lambda row: row["name"])
    assert "DivisionByZero" in alpha["last_error"] and alpha["last_fetched_at"] and alpha["etag"] is None
    assert beta["last_error"] is None and beta["etag"] == '"new"'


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
        article_repo.attach_to_event(conn, article_id, "bge-m3", 0.7, 0.6, timedelta(hours=72))


def test_an_old_article_fetched_late_does_not_join_a_newer_event(conn):
    add_source(conn, "bbc")
    add_article(conn, "bbc", "Syria today", hours_ago=1)
    embed_pending(conn, fake_embed)
    cluster_pending(conn)
    add_article(conn, "bbc", "Syria ten days ago", hours_ago=240)
    embed_pending(conn, fake_embed)
    cluster_pending(conn)
    assert len(events(conn)) == 2


def test_a_loose_event_does_not_attract_everything_on_its_theme(conn):
    # Four articles that only share a theme (axis 0): a fifth is at 0.50 from each, 0.63 from the centroid.
    members = [str(blend((0, 1.0), (i, 1.0))) for i in range(1, 5)]
    event_id = conn.execute(
        """
        INSERT INTO event (model, centroid, first_seen_at, last_seen_at)
        SELECT 'bge-m3', avg(v), now() - interval '3 hours', now()
          FROM unnest(%(vectors)s::vector[]) AS v
        RETURNING id
        """,
        {"vectors": members},
    ).fetchone()["id"]
    add_source(conn, "wired")
    add_article(conn, "wired", "AI subject 5", hours_ago=1)
    embed_pending(conn, lambda texts: [blend((0, 1.0), (5, 1.0)) for _ in texts])
    article_id = conn.execute("SELECT id FROM article").fetchone()["id"]

    def attach(cohesion: float) -> object:
        """Attach the article with the given cohesion and return its event."""
        with conn.transaction(force_rollback=True):
            return article_repo.attach_to_event(
                conn, article_id, "bge-m3", 0.6, cohesion, timedelta(hours=72)
            )

    assert attach(0.0) == event_id
    assert attach(0.6) != event_id


def test_the_next_closest_event_is_taken_when_the_closest_is_too_loose(conn):
    add_source(conn, "bbc")
    add_article(conn, "bbc", "Syria: peacekeepers killed", hours_ago=1)
    embed_pending(conn, fake_embed)
    article_id = conn.execute("SELECT id FROM article").fetchone()["id"]
    # A short centroid is the mark of a loose event: same direction, but little in common on average.
    loose = [v * 0.5 for v in blend((0, 1.0))]
    tight = blend((0, 0.9), (7, 0.4))
    ids = [
        conn.execute(
            """
            INSERT INTO event (model, centroid, first_seen_at, last_seen_at)
            VALUES ('bge-m3', %(centroid)s::vector, now(), now())
            RETURNING id
            """,
            {"centroid": str(centroid)},
        ).fetchone()["id"]
        for centroid in (loose, tight)
    ]
    chosen = article_repo.attach_to_event(conn, article_id, "bge-m3", 0.7, 0.6, timedelta(hours=72))
    assert chosen == ids[1]
