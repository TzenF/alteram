from uuid import uuid4

from fastapi.testclient import TestClient

from app.services.pipeline import cluster_pending, embed_pending
from tests.factories import add_article, fake_embed


def event_id(client: TestClient, word: str) -> str:
    """Return the id of the event whose title contains the word."""
    return next(e["id"] for e in client.get("/api/events").json() if word in e["title"])


def test_events_are_ranked_by_number_of_sources(client, world):
    events = client.get("/api/events").json()
    assert [e["source_count"] for e in events] == [3, 1, 1]
    syria = events[0]
    assert syria["article_count"] == 4
    assert syria["countries"] == ["FR", "GB", "US"]
    assert syria["languages"] == ["en", "fr"]
    assert syria["first_source"] == "bbc"
    assert syria["title"].startswith(("Syria", "Syrie"))


def test_events_can_require_several_sources(client, world):
    assert len(client.get("/api/events", params={"min_sources": 2}).json()) == 1


def test_old_events_are_left_out(client, world):
    add_article(world, "nyt", "PSG: a look back", hours_ago=24 * 10)
    embed_pending(world, fake_embed)
    cluster_pending(world)
    assert len(client.get("/api/events", params={"hours": 48}).json()) == 3
    assert len(client.get("/api/events", params={"hours": 24 * 30}).json()) == 4


def test_event_detail_shows_coverage_order_and_delays(client, world):
    detail = client.get(f"/api/events/{event_id(client, 'Syri')}").json()
    sources = detail["sources"]
    assert [s["name"] for s in sources] == ["bbc", "rfi", "nyt"]
    assert [s["delay_minutes"] for s in sources] == [0, 60, 150]
    titles = [a["title"] for a in sources[0]["articles"]]
    assert titles == ["Syria: peacekeepers killed", "Syria: UN demands inquiry"]
    firsts = [s["articles"][0]["id"] for s in sources]
    assert detail["headlines"][0] == firsts[0]
    assert sorted(detail["headlines"]) == sorted(firsts)


def test_event_detail_lists_who_did_not_cover_it(client, world):
    world.execute("UPDATE feed SET last_error = 'HTTPStatusError: 503' WHERE url LIKE '%nyt%'")
    world.commit()
    missing = client.get(f"/api/events/{event_id(client, 'PSG')}").json()["missing_sources"]
    assert {m["name"]: m["feed_failing"] for m in missing} == {"rfi": False, "nyt": True}


def test_inactive_sources_are_not_listed_as_missing(client, world):
    world.execute("UPDATE source SET active = false WHERE name = 'nyt'")
    world.commit()
    missing = client.get(f"/api/events/{event_id(client, 'PSG')}").json()["missing_sources"]
    assert [m["name"] for m in missing] == ["rfi"]


def test_unknown_event_is_404(client, world):
    assert client.get(f"/api/events/{uuid4()}").status_code == 404


def test_opening_an_article_logs_a_reading_and_redirects(client, world):
    article = world.execute("SELECT id, url FROM article WHERE title = 'PSG win the cup'").fetchone()
    response = client.get(f"/api/articles/{article['id']}/open", follow_redirects=False)
    assert response.status_code == 307
    assert response.headers["location"] == article["url"]
    assert world.execute("SELECT count(*) AS n FROM reading").fetchone()["n"] == 1


def test_opening_an_unknown_article_is_404_and_logs_nothing(client, world):
    assert client.get(f"/api/articles/{uuid4()}/open", follow_redirects=False).status_code == 404
    assert world.execute("SELECT count(*) AS n FROM reading").fetchone()["n"] == 0


def test_sources_show_fetch_state_and_recent_articles(client, world):
    world.execute("UPDATE feed SET last_error = 'no usable entries' WHERE url LIKE '%nyt%'")
    world.commit()
    sources = {s["name"]: s for s in client.get("/api/sources").json()}
    assert sources["bbc"]["articles_24h"] == 3
    assert sources["nyt"]["last_error"] == "no usable entries"
    assert sources["rfi"]["last_error"] is None


def test_events_can_be_filtered_by_the_country_language_or_media_type_of_an_outlet(client, world):
    def titles(**params):
        return sorted(e["title"][:5] for e in client.get("/api/events", params=params).json())

    assert titles(country="US") == ["Syria"]
    assert titles(country="fr") == sorted(t for t in titles() if t != "PSG w")
    assert titles(language="fr", country="GB") == []
    assert titles(media_type="newspaper") == titles()
    assert titles(media_type="online") == []
