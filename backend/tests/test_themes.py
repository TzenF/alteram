"""A theme (articles on one subject that tell different things) is left out of the lists of stories."""

from datetime import timedelta

import psycopg
import pytest

from app.adapters.recommendations import unread_stories
from app.services.pipeline import cluster_pending, embed_pending
from tests.factories import add_article, add_source, blend


def add_event(conn: psycopg.Connection, title: str, outlets: int, twins: int = 0) -> None:
    """Add one event with an article per outlet, of which `twins` tell the same fact."""
    for i in range(outlets):
        add_source(conn, f"outlet{i}")
        add_article(conn, f"outlet{i}", f"{title} {i}", hours_ago=2 + i / 10)

    # Any two articles are at 0.72: enough for one event, too little for twins, which are identical.
    def embed(texts: list[str]) -> list[list[float]]:
        """Embed the articles by their number: the first `twins` ones are identical."""
        numbers = [int(text.split()[-1].rstrip(".")) for text in texts]
        return [blend((0, 1.6), (max(number, twins - 1) + 1, 1.0)) for number in numbers]

    embed_pending(conn, embed)
    cluster_pending(conn)
    assert conn.execute("SELECT count(DISTINCT event_id) AS n FROM article").fetchone()["n"] == 1


@pytest.mark.parametrize(
    ("outlets", "twins", "listed"),
    [
        (5, 0, False),
        (5, 2, False),  # 40 % of the articles
        (5, 3, True),
        (4, 0, True),  # too few articles to tell
    ],
)
def test_an_event_whose_articles_rarely_have_a_twin_is_not_listed(client, conn, outlets, twins, listed):
    add_event(conn, "AI subject", outlets, twins)
    assert len(client.get("/api/events").json()) == listed
    reader = conn.execute("SELECT id FROM reader").fetchone()["id"]
    assert len(unread_stories(conn, reader, timedelta(hours=48))) == listed


def test_a_theme_is_not_a_big_story_missed_but_its_page_still_opens(client, conn):
    add_event(conn, "AI subject", outlets=5)
    assert client.get("/api/bubble").json()["missed"] == []
    event = conn.execute("SELECT id FROM event").fetchone()["id"]
    assert client.get(f"/api/events/{event}").status_code == 200


def test_a_late_twin_marks_the_article_already_there(conn):
    add_event(conn, "AI subject", outlets=2, twins=2)
    assert [r["has_twin"] for r in conn.execute("SELECT has_twin FROM article").fetchall()] == [True, True]
