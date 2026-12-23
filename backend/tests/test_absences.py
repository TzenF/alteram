"""What an event says of the outlets absent from it, and of who was first."""

from datetime import datetime, timedelta

import pytest

from app.adapters import articles as article_repo
from app.domain.coverage import SourceCoverage, first_sources
from app.services.pipeline import embed_pending
from tests.factories import add_article, add_source, blend

# Similarity with the Lords: 0.78 for the plan, over 0.75, and 0.60 for the strike.
VECTORS = {
    "Lords": blend((0, 1.0)),
    "Plan": blend((0, 0.78), (1, 0.6258)),
    "Strike": blend((0, 0.6), (2, 0.8)),
}


def embed(texts: list[str]) -> list[list[float]]:
    """Embed each text by its first word."""
    return [VECTORS[text.split()[0]] for text in texts]


@pytest.fixture
def lords(conn, client) -> dict:
    """Build a story split in two events, then return the detail of its first half."""
    for outlet in ("bbc", "rfi", "nyt", "dw"):
        add_source(conn, outlet)
    add_article(conn, "bbc", "Lords to be abolished", hours_ago=3)
    add_article(conn, "rfi", "Plan for ten years", hours_ago=4)
    add_article(conn, "nyt", "Strike in the north", hours_ago=4)
    add_article(conn, "dw", "Plan of another time", hours_ago=24 * 5)
    embed_pending(conn, embed)
    # A higher threshold than the real one keeps the plan out of the event, as a crowded event would.
    for article in article_repo.unclustered_articles(conn, "bge-m3", 10):
        article_repo.attach_to_event(conn, article, "bge-m3", 0.9, 0.6, timedelta(hours=72))
    events = {e["title"]: e["id"] for e in client.get("/api/events", params={"hours": 200}).json()}
    detail = client.get(f"/api/events/{events['Lords to be abolished']}").json()
    return {"events": events, "missing": {m["name"]: m["close_story"] for m in detail["missing_sources"]}}


def test_an_absent_outlet_with_a_close_article_is_said_to_have_run_a_close_story(lords):
    assert lords["missing"]["rfi"] == {
        "event_id": lords["events"]["Plan for ten years"],
        "title": "Plan for ten years",
        "language": "en",
    }


def test_a_far_or_an_old_article_is_not_a_close_story(lords):
    assert lords["missing"]["nyt"] is None
    assert lords["missing"]["dw"] is None


def coverage(*delays: int) -> list[SourceCoverage]:
    """Build the coverage of sources A, B, C… with these delays in minutes."""
    return [
        SourceCoverage(name, name, "FR", "newspaper", datetime.now(), delay)
        for name, delay in zip("ABCD", delays, strict=False)
    ]


@pytest.mark.parametrize(
    ("delays", "first"),
    [
        ((0, 15, 40), ["A"]),
        ((0, 14, 40), ["A", "B"]),
        ((0, 24 * 60), ["A"]),
        ((0, 24 * 60 + 1), []),
        ((0,), []),
    ],
)
def test_who_was_first_is_only_said_when_it_can_be_known(delays, first):
    assert first_sources(coverage(*delays)) == first
