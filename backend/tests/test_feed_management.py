from collections.abc import AsyncIterator, Iterator
from datetime import timedelta

import httpx
import psycopg
import pytest
from fastapi.testclient import TestClient

from app.adapters import sources as source_repo
from app.api.deps import get_conn
from app.api.sources import get_http_client
from app.main import app
from tests.factories import add_source

RSS = (
    b'<?xml version="1.0"?><rss version="2.0"><channel>'
    b"<item><title>One</title><link>https://feed.test/1</link></item>"
    b"<item><title>Two</title><link>https://feed.test/2</link></item>"
    b"</channel></rss>"
)


def network(request: httpx.Request) -> httpx.Response:
    """Answer like the web would: an RSS feed at /rss, nothing elsewhere."""
    return httpx.Response(200, content=RSS) if request.url.path == "/rss" else httpx.Response(404)


@pytest.fixture
def client(conn: psycopg.Connection) -> Iterator[TestClient]:
    """Give an API client on the test database, with a mocked network."""

    async def mocked() -> AsyncIterator[httpx.AsyncClient]:
        async with httpx.AsyncClient(transport=httpx.MockTransport(network)) as http:
            yield http

    app.dependency_overrides[get_conn] = lambda: conn
    app.dependency_overrides[get_http_client] = mocked
    yield TestClient(app)
    app.dependency_overrides.clear()


def new_feed(**overrides) -> dict:
    """Return the body of a feed to add."""
    return {
        "outlet": "Numerama",
        "url": "https://numerama.test/rss",
        "country": "fr",
        "language": "fr",
        "media_type": "online",
        "categories": ["tech", "science"],
        **overrides,
    }


def test_checking_a_feed_shows_its_entries_or_its_error(client):
    ok = client.post("/api/feeds/check", json={"url": "https://site.test/rss"}).json()
    assert (ok["ok"], ok["entries"], ok["titles"]) == (True, 2, ["One", "Two"])
    broken = client.post("/api/feeds/check", json={"url": "https://site.test/gone"}).json()
    assert not broken["ok"] and "404" in broken["error"]


def test_adding_a_feed_creates_its_outlet_with_categories(client, conn):
    assert client.post("/api/feeds", json=new_feed()).status_code == 201
    feed = next(f for f in client.get("/api/sources").json() if f["name"] == "Numerama")
    assert (feed["country"], feed["categories"], feed["active"]) == ("FR", ["tech", "science"], True)
    assert source_repo.due_feeds(conn, timedelta(minutes=15))[0].url == "https://numerama.test/rss"


def test_adding_a_feed_to_an_existing_outlet_keeps_the_outlet(client, conn):
    add_source(conn, "lemonde", language="fr", country="FR")
    body = new_feed(outlet="lemonde", url="https://lemonde.test/pixels", country="US", media_type="online")
    assert client.post("/api/feeds", json=body).status_code == 201
    outlets = conn.execute("SELECT name, country, media_type FROM source").fetchall()
    assert [(o["name"], o["country"], o["media_type"]) for o in outlets] == [("lemonde", "FR", "newspaper")]


def test_a_feed_cannot_be_added_twice_nor_with_bad_values(client):
    def status(**overrides) -> int:
        return client.post("/api/feeds", json=new_feed(**overrides)).status_code

    assert status() == 201
    assert status(outlet="Other") == 409
    assert status(url="https://x.test/a", categories=["cooking"]) == 422
    assert status(url="https://x.test/b", media_type="blog") == 422
    assert status(url="ftp://x.test/c") == 422
    assert status(url="https://x.test/d", categories=[]) == 422


def test_a_feed_can_be_deactivated_and_recategorised(client, conn):
    add_source(conn, "verge", categories="tech")
    feed_id = client.get("/api/sources").json()[0]["id"]
    assert client.patch(f"/api/feeds/{feed_id}", json={"active": False}).status_code == 204
    assert source_repo.due_feeds(conn, timedelta(minutes=15)) == []
    body = {"categories": ["video_games", "tech"]}
    assert client.patch(f"/api/feeds/{feed_id}", json=body).status_code == 204
    feed = client.get("/api/sources").json()[0]
    assert (feed["active"], feed["categories"]) == (False, ["tech", "video_games"])


def test_editing_an_unknown_feed_or_category_is_refused(client, conn):
    add_source(conn, "verge", categories="tech")
    feed_id = client.get("/api/sources").json()[0]["id"]
    assert client.patch(f"/api/feeds/{feed_id}", json={"categories": ["cooking"]}).status_code == 422
    assert client.get("/api/sources").json()[0]["categories"] == ["tech"]
    missing = "00000000-0000-0000-0000-000000000000"
    assert client.patch(f"/api/feeds/{missing}", json={"active": True}).status_code == 404


def test_export_writes_the_active_feeds_in_the_seed_format(conn):
    add_source(conn, "verge", country="US", categories="video_games;tech")
    add_source(conn, "old", categories="world")
    conn.execute("UPDATE feed SET active = false WHERE url LIKE '%old%'")
    rows = source_repo.export_feeds(conn)
    assert rows == [
        {
            "outlet": "verge",
            "feed_url": "https://verge.test/rss",
            "country": "US",
            "language": "en",
            "media_type": "newspaper",
            "categories": "tech;video_games",
        }
    ]
