import math

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.domain.bubble import compare, diversity, split_outlets, top_outlets
from app.services.pipeline import cluster_pending, embed_pending
from tests.factories import add_article, add_source, fake_embed


def test_diversity_is_zero_for_one_outlet_and_one_when_every_followed_outlet_is_read_equally():
    assert diversity([5], followed_outlets=10) == 0
    assert diversity([1] * 10, followed_outlets=10) == pytest.approx(1)
    assert diversity([1, 1], followed_outlets=4) == pytest.approx(math.log(2) / math.log(4))


def test_diversity_needs_readings():
    assert diversity([], followed_outlets=10) is None


def test_shares_compare_readings_with_what_was_available():
    shares = {s.key: s for s in compare({"tech": 3, "music": 1}, {"tech": 10, "world": 30})}
    assert list(shares) == ["world", "tech", "music"]
    assert (shares["tech"].read_share, shares["tech"].available_share) == (0.75, 0.25)
    assert (shares["world"].read_share, shares["music"].available_share) == (0, 0)


def test_top_outlets_are_ranked_with_their_share():
    top = top_outlets({"RFI": 2, "BBC": 1, "Le Monde": 1}, limit=2)
    assert [(o.name, o.readings, o.share) for o in top] == [("RFI", 2, 0.5), ("BBC", 1, 0.25)]


def test_outlets_are_split_between_opened_and_not_opened():
    readings = {"RFI": 1, "BBC": 3, "Unfollowed": 5}
    assert split_outlets(readings, ["BBC", "DW", "RFI"]) == (["BBC", "RFI"], ["DW"])


def read(conn: psycopg.Connection, title: str) -> None:
    """Log that the only account opened an article."""
    query = """
        INSERT INTO reading (reader_id, article_id)
        SELECT r.id, a.id FROM reader r, article a WHERE a.title = %s
    """
    conn.execute(query, (title,))
    conn.commit()


@pytest.fixture
def reader(conn: psycopg.Connection, client: TestClient) -> psycopg.Connection:
    """Build five outlets, a big Syria story (5 outlets), a tech story, and two readings of the tech story."""
    for name in ("bbc", "rfi", "nyt", "lemonde", "dw"):
        add_source(conn, name, language="fr" if name in ("rfi", "lemonde") else "en", categories="world")
    add_source(conn, "verge", country="US", categories="tech")
    for i, name in enumerate(("bbc", "rfi", "nyt", "lemonde", "dw")):
        add_article(conn, name, f"Syria strike, report {i}", hours_ago=5 - i * 0.5)
    add_article(conn, "verge", "The iPhone is here", hours_ago=2)
    add_article(conn, "verge", "iPhone review", hours_ago=1)
    embed_pending(conn, fake_embed)
    cluster_pending(conn)
    read(conn, "The iPhone is here")
    read(conn, "iPhone review")
    return conn


def test_bubble_shows_diversity_shares_and_top_outlets(client, reader):
    bubble = client.get("/api/bubble", params={"days": 7}).json()
    assert (bubble["reading_count"], bubble["opened"]) == (2, ["verge"])
    assert bubble["not_opened"] == ["bbc", "dw", "lemonde", "nyt", "rfi"]
    assert bubble["diversity"] == 0
    assert bubble["top_outlets"] == [{"name": "verge", "readings": 2, "share": 1.0}]
    categories = {c["key"]: c for c in bubble["categories"]}
    assert categories["tech"]["read_share"] == 1.0
    assert categories["world"]["read_share"] == 0 and categories["world"]["available_share"] > 0.7
    languages = {s["key"]: s["available_share"] for s in bubble["languages"]}
    assert languages == {"en": 5 / 7, "fr": 2 / 7}


def test_bubble_lists_the_big_stories_the_reader_missed(client, reader):
    missed = client.get("/api/bubble").json()["missed"]
    assert [(e["source_count"], "Syria" in e["title"]) for e in missed] == [(5, True)]
    read(reader, "Syria strike, report 0")
    assert client.get("/api/bubble").json()["missed"] == []


def test_bubble_without_readings_has_no_diversity(client, conn):
    bubble = client.get("/api/bubble").json()
    assert (bubble["reading_count"], bubble["diversity"], bubble["top_outlets"]) == (0, None, [])
