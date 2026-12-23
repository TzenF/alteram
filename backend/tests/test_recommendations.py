from uuid import uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.domain import recommendations
from app.domain.bubble import Share, compare
from app.domain.recommendations import (
    ELSEWHERE,
    blind_spots,
    group_countries,
    other_sides,
    pick_stories,
    thresholds,
    topics,
)
from app.services.pipeline import cluster_pending, embed_pending
from tests.factories import add_article, add_source, fake_embed

URL = "/api/recommendations"


def candidate(outlet: str, country: str, similarity: float, event: int = 1, **relevance: float) -> dict:
    """Build another outlet's article on a story read in a British outlet."""
    return {
        "event_id": event,
        "source_name": outlet,
        "country": country,
        "read_country": "GB",
        "relevance": 0.9,
        "read_relevance": 0.9,
        "similarity": similarity,
        **relevance,
    }


def names(picked: list[dict]) -> list[str]:
    """Return the outlets picked."""
    return [row["source_name"] for row in picked]


def test_the_other_side_comes_from_another_country_then_from_the_furthest_headline():
    rows = [candidate("Sky News", "GB", 0.66), candidate("DW", "DE", 0.8), candidate("RFI", "FR", 0.7)]
    assert names(other_sides(rows, limit=3)) == ["RFI"]
    assert names(other_sides(rows[:1], limit=3)) == ["Sky News"]


def test_the_other_side_leaves_out_articles_off_the_story():
    far_from_the_story = candidate("Polygon", "US", 0.7, relevance=0.79)
    far_from_what_was_read = candidate("NPR", "US", 0.64)
    # What was read was itself put in the wrong story: any other article would be about something else.
    read_by_mistake = candidate("L'Équipe", "FR", 0.7, read_relevance=0.79)
    assert other_sides([far_from_the_story, far_from_what_was_read, read_by_mistake], limit=3) == []


def test_the_other_side_names_each_outlet_once_and_stops_at_the_limit():
    rows = [
        candidate("DW", "DE", 0.7, event=1),
        candidate("DW", "DE", 0.7, event=2),
        candidate("RFI", "FR", 0.8, event=2),
        candidate("DW", "DE", 0.7, event=3),
        candidate("CNN", "US", 0.7, event=4),
    ]
    assert names(other_sides(rows, limit=3)) == ["DW", "RFI", "CNN"]
    assert names(other_sides(rows, limit=2)) == ["DW", "RFI"]


@pytest.mark.parametrize(
    ("readings", "share", "expected"),
    [(1, 0.10, True), (2, 0.10, False), (0, 0.099, False), (3, 0.20, True), (3.4, 0.20, False)],
)
def test_hardly_read_means_at_least_five_expected_and_less_than_a_third_read(readings, share, expected):
    # 50 readings: 5 expected for a share of 10 %, 10 for 20 %.
    shares = compare({"sport": readings, "world": 50 - readings}, {"sport": share, "world": 1 - share})
    assert next(s for s in shares if s.key == "sport").under_read is expected


def test_blind_spots_start_with_the_most_readings_missing():
    sport = Share("sport", 0, 0.1, readings=1, expected=6)
    world = Share("world", 0, 0.2, readings=2, expected=12)
    tech = Share("tech", 0, 0.2, readings=12, expected=12)
    france = Share("FR", 0, 0.5, readings=5, expected=30)
    spots = blind_spots({"category": [sport, world, tech], "country": [france]}, limit=2)
    assert [(s.kind, s.key) for s in spots] == [("country", "FR"), ("category", "world")]


def test_thresholds_say_how_many_readings_it_takes():
    shares = {"category": compare({}, {"sport": 11, "world": 89}), "country": []}
    assert [(t.key, t.readings) for t in thresholds(shares)] == [("world", 6), ("sport", 46)]


def test_small_countries_are_judged_together():
    outlets = {"FR": 42, "GB": 10, "DE": 9, "QA": 1}
    assert group_countries({"FR": 5, "GB": 2, "DE": 1, "QA": 2}, outlets) == {"FR": 5, "GB": 2, ELSEWHERE: 3}


def test_front_pages_and_declined_topics_are_left_out():
    shares = compare({}, {"none": 1, "general": 1, "sport": 1, "tech": 1})
    assert [s.key for s in topics(shares, {"sport"})] == ["tech"]


def test_stories_are_not_repeated_and_come_from_different_outlets():
    rows = [{"id": i, "source_name": name} for i, name in enumerate(("DW", "DW", "RFI", "CNN"))]
    taken = {2}
    assert [r["id"] for r in pick_stories(rows, taken, limit=2)] == [0, 3]
    assert taken == {0, 2, 3}


def read(conn: psycopg.Connection, client: TestClient, title: str) -> None:
    """Open an article, as a click on its link does."""
    article = conn.execute("SELECT id FROM article WHERE title = %s", (title,)).fetchone()["id"]
    assert client.get(f"/api/articles/{article}/open", follow_redirects=False).status_code == 307


def test_the_other_side_of_a_story_read_is_an_outlet_never_opened(client, other, world):
    assert client.get(URL).json()["other_sides"] == []
    read(world, client, "Syrie : deux casques bleus tués")
    side = client.get(URL).json()["other_sides"][0]
    assert side["read"] == {
        "title": "Syrie : deux casques bleus tués",
        "language": "fr",
        "source_name": "rfi",
    }
    assert side["other"]["source_name"] in ("bbc", "nyt")
    # Opening the suggestion makes its outlet known: the next one takes its place, until none is left.
    read(world, client, side["other"]["title"])
    following = client.get(URL).json()["other_sides"][0]["other"]["source_name"]
    assert {side["other"]["source_name"], following} == {"bbc", "nyt"}
    assert other.get(URL).json()["other_sides"] == []


@pytest.fixture
def one_sided(
    conn: psycopg.Connection, client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> psycopg.Connection:
    """Build a reader of tech only: 12 of 24 articles are sport, from two outlets, in two stories."""
    monkeypatch.setattr(recommendations, "MIN_OUTLETS", 3)
    for name, country in (("verge", "US"), ("wired", "US"), ("cnet", "US")):
        add_source(conn, name, country=country, categories="tech")
    add_source(conn, "lequipe", language="fr", country="FR", categories="sport")
    add_source(conn, "marca", country="ES", categories="sport")
    for i in range(12):
        add_article(conn, ("verge", "wired", "cnet")[i % 3], f"iPhone report {i}", hours_ago=3 + i / 10)
    for i in range(6):
        add_article(conn, "lequipe", f"PSG article {i}", hours_ago=3 + i / 10)
        add_article(conn, "marca", f"PSG story {i}", hours_ago=4 + i / 10)
    embed_pending(conn, fake_embed)
    cluster_pending(conn)
    for i in range(12):
        read(conn, client, f"iPhone report {i}")
    return conn


def test_what_is_hardly_read_comes_with_stories_to_start(client, one_sided):
    found = client.get(URL).json()
    assert (found["reading_count"], found["main_countries"], found["declined"]) == (12, ["US"], [])
    spots = {s["key"]: s for s in found["blind_spots"]}
    assert set(spots) == {"sport", ELSEWHERE}
    assert (spots["sport"]["readings"], spots["sport"]["expected"]) == (0, 6)
    # One sport story exists: it goes to the first blind spot, and is not proposed twice.
    stories = [s for spot in found["blind_spots"] for s in spot["stories"]]
    assert ["PSG" in s["event"]["title"] for s in stories] == [True]
    assert {"category": "sport", "country": ELSEWHERE}.items() >= {
        (s["kind"], s["key"]) for s in spots.values()
    }


def test_a_place_comes_with_the_article_of_one_of_its_outlets(client, one_sided):
    assert client.put(f"{URL}/declined/sport").status_code == 204
    spot = client.get(URL).json()["blind_spots"][0]
    assert spot["key"] == ELSEWHERE
    assert spot["stories"][0]["article"]["source_name"] in ("lequipe", "marca")


def test_a_declined_topic_is_not_suggested_until_it_is_accepted_again(client, other, one_sided):
    for _ in range(2):
        assert client.put(f"{URL}/declined/sport").status_code == 204
    found = client.get(URL).json()
    assert found["declined"] == ["sport"]
    assert "sport" not in [s["key"] for s in found["blind_spots"] + found["thresholds"]]
    assert other.get(URL).json()["declined"] == []
    assert client.delete(f"{URL}/declined/sport").status_code == 204
    assert "sport" in [s["key"] for s in client.get(URL).json()["blind_spots"]]


def test_an_unknown_topic_cannot_be_declined(client):
    assert client.put(f"{URL}/declined/{uuid4()}").status_code == 404
