from collections.abc import Iterator

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.adapters import articles as article_repo
from app.adapters import sources as source_repo
from app.api.deps import get_conn
from app.domain.article import ParsedArticle
from app.main import app
from app.services.pipeline import cluster_pending, embed_pending
from tests.factories import NOW, add_article, add_source, fake_embed, feed


@pytest.fixture
def client(conn: psycopg.Connection) -> Iterator[TestClient]:
    """Give an API client that reads the test database."""
    app.dependency_overrides[get_conn] = lambda: conn
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def outlets(conn: psycopg.Connection) -> psycopg.Connection:
    """Build a general outlet with a tech section, a general-only outlet, a tech outlet and a music outlet."""
    add_source(conn, "bbc", country="GB")
    add_source(conn, "bbc", country="GB", categories="tech", section="technology")
    add_source(conn, "lemonde", language="fr")
    add_source(conn, "verge", country="US", categories="tech;video_games")
    add_source(conn, "pitchfork", country="US", categories="music")
    add_article(conn, "bbc", "Syria: peacekeepers killed", hours_ago=3)
    add_article(conn, "lemonde", "Syrie : deux casques bleus tués", hours_ago=2)
    add_article(conn, "verge", "The new iPhone is here", hours_ago=2)
    embed_pending(conn, fake_embed)
    cluster_pending(conn)
    return conn


def event(client: TestClient, word: str, **params) -> dict:
    """Return the listed event whose title contains the word."""
    return next(e for e in client.get("/api/events", params=params).json() if word in e["title"])


def test_a_front_page_story_expects_the_front_page_outlets_only(client, outlets):
    syria = event(client, "Syri")
    assert syria["categories"] == []
    assert syria["main_category"] is None
    assert syria["expected_count"] == 2
    detail = client.get(f"/api/events/{syria['id']}").json()
    assert detail["missing_sources"] == []


def test_a_tech_story_expects_every_outlet_with_a_tech_feed(client, outlets):
    iphone = event(client, "iPhone")
    assert iphone["categories"] == ["tech", "video_games"]
    assert iphone["expected_count"] == 2
    missing = client.get(f"/api/events/{iphone['id']}").json()["missing_sources"]
    assert [m["name"] for m in missing] == ["bbc"]


def test_events_can_be_filtered_by_category(client, outlets):
    titles = [e["title"] for e in client.get("/api/events", params={"category": "tech"}).json()]
    assert titles == ["The new iPhone is here"]
    assert client.get("/api/events", params={"category": "music"}).json() == []


def test_an_article_in_two_feeds_of_one_outlet_is_stored_once_and_counted_once(conn):
    add_source(conn, "lemonde", language="fr")
    add_source(conn, "lemonde", language="fr", categories="tech", section="pixels")
    url = "https://lemonde.test/iphone"
    article = ParsedArticle(url=url, title="L'iPhone arrive", excerpt="", published_at=NOW)
    assert article_repo.insert_articles(conn, feed(conn, "lemonde"), [article]) == 1
    assert article_repo.insert_articles(conn, feed(conn, "lemonde", "pixels"), [article]) == 0
    embed_pending(conn, fake_embed)
    cluster_pending(conn)
    row = conn.execute("SELECT categories, source_count, article_count FROM event_overview").fetchone()
    assert (row["categories"], row["source_count"], row["article_count"]) == (["tech"], 1, 1)


def test_reloading_a_feed_replaces_its_categories(conn):
    add_source(conn, "verge", categories="tech;video_games")
    add_source(conn, "verge", categories="tech;film_tv")
    rows = conn.execute("SELECT category FROM feed_category ORDER BY category").fetchall()
    assert [r["category"] for r in rows] == ["film_tv", "tech"]
    assert conn.execute("SELECT count(*) AS n FROM feed").fetchone()["n"] == 1


def test_an_unknown_category_is_refused(conn):
    with pytest.raises(psycopg.errors.ForeignKeyViolation):
        add_source(conn, "verge", categories="cooking")


def test_feeds_and_categories_are_listed(client, outlets):
    feeds = client.get("/api/sources").json()
    bbc_tech = next(f for f in feeds if f["url"].endswith("/technology"))
    assert (bbc_tech["name"], bbc_tech["categories"], bbc_tech["articles_24h"]) == ("bbc", ["tech"], 0)
    categories = [c["slug"] for c in client.get("/api/categories").json()]
    assert categories[:2] == ["world", "politics"] and categories[-1] == "general"
    assert len(source_repo.categories(outlets)) == 16


def test_one_mixed_feed_does_not_tag_a_story_with_its_minor_category(conn):
    add_source(conn, "lemonde", language="fr", categories="economy")
    add_source(conn, "france24", language="fr", categories="economy;tech")
    add_article(conn, "lemonde", "PSG : le club change de propriétaire", hours_ago=2)
    add_article(conn, "france24", "PSG vendu à un fonds", hours_ago=1)
    embed_pending(conn, fake_embed)
    cluster_pending(conn)
    assert conn.execute("SELECT categories FROM event_overview").fetchone()["categories"] == ["economy"]


def main_category(conn: psycopg.Connection, *feeds: str) -> str:
    """Return the main category of one story listed by outlets with these categories, one feed each."""
    for number, categories in enumerate(feeds):
        add_source(conn, f"outlet{number}", categories=categories)
        add_article(conn, f"outlet{number}", f"PSG story {number}", hours_ago=number + 1)
    embed_pending(conn, fake_embed)
    cluster_pending(conn)
    return conn.execute("SELECT event_main_category(id) AS main FROM event").fetchone()["main"]


def test_the_main_category_is_the_one_with_the_most_votes(conn):
    assert main_category(conn, "sport", "economy", "economy") == "economy"


def test_world_is_the_main_category_only_when_no_other_topic_is_strong(conn):
    assert main_category(conn, "world", "world", "economy") == "economy"


def test_world_stays_the_main_category_when_other_topics_are_weak(conn):
    assert main_category(conn, "world", "world", "world", "economy") == "world"
