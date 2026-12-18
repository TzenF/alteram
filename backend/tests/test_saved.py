from uuid import uuid4

import pytest


def saved(client, kind: str) -> dict[str, bool]:
    """Return the saved items of one kind: whether each title has been read."""
    return {i["title"]: i["read_at"] is not None for i in client.get("/api/saved").json()[kind]}


def article_id(conn, title: str) -> str:
    """Return an article's id from its title."""
    return str(conn.execute("SELECT id FROM article WHERE title = %s", (title,)).fetchone()["id"])


def psg_event(client) -> str:
    """Return the id of the event about PSG."""
    return next(e["id"] for e in client.get("/api/events").json() if "PSG" in e["title"])


def test_an_event_and_an_article_are_kept_with_what_the_page_shows(client, world):
    event, article = psg_event(client), article_id(world, "Hommage à Ginette Kolinka")
    assert client.put(f"/api/saved/events/{event}").status_code == 204
    assert client.put(f"/api/saved/articles/{article}").status_code == 204
    items = client.get("/api/saved").json()
    assert [(e["id"], e["source_count"], e["read_at"]) for e in items["events"]] == [(event, 1, None)]
    assert [(a["id"], a["source_name"], a["country"]) for a in items["articles"]] == [(article, "rfi", "FR")]


def test_a_saved_article_tells_how_many_outlets_ran_its_story(client, world):
    client.put(f"/api/saved/articles/{article_id(world, 'Syria: UN demands inquiry')}")
    article = client.get("/api/saved").json()["articles"][0]
    assert (article["source_count"], article["expected_count"]) == (3, 3)


def test_saving_twice_keeps_one_item_and_the_last_saved_comes_first(client, world):
    first, second = article_id(world, "PSG win the cup"), article_id(world, "Hommage à Ginette Kolinka")
    for target in (first, second, first):
        client.put(f"/api/saved/articles/{target}")
    assert list(saved(client, "articles")) == ["Hommage à Ginette Kolinka", "PSG win the cup"]


def test_an_item_is_marked_read_then_to_read_again_then_removed(client, world):
    url = f"/api/saved/events/{psg_event(client)}"
    client.put(url)
    assert client.patch(url, json={"read": True}).status_code == 204
    assert saved(client, "events") == {"PSG win the cup": True}
    client.patch(url, json={"read": False})
    assert saved(client, "events") == {"PSG win the cup": False}
    client.patch(url, json={"read": True})
    client.put(url)
    assert saved(client, "events") == {"PSG win the cup": False}
    assert client.delete(url).status_code == 204
    assert saved(client, "events") == {}


def test_opening_a_saved_article_counts_as_a_reading_and_marks_it_read(client, world):
    article = article_id(world, "PSG win the cup")
    client.put(f"/api/saved/articles/{article}")
    client.get(f"/api/articles/{article}/open", follow_redirects=False)
    assert saved(client, "articles") == {"PSG win the cup": True}
    assert world.execute("SELECT count(*) AS n FROM reading").fetchone()["n"] == 1


def test_items_read_long_ago_are_not_listed(client, world):
    article = article_id(world, "PSG win the cup")
    client.put(f"/api/saved/articles/{article}")
    world.execute("UPDATE saved_item SET read_at = now() - interval '31 days'")
    world.commit()
    assert saved(client, "articles") == {}


@pytest.mark.parametrize("kind", ["events", "articles"])
def test_an_unknown_item_is_404(client, world, kind):
    url = f"/api/saved/{kind}/{uuid4()}"
    assert client.put(url).status_code == 404
    assert client.patch(url, json={"read": True}).status_code == 404
    assert client.delete(url).status_code == 204
    assert client.put(f"/api/saved/sources/{uuid4()}").status_code == 422
