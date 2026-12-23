"""Every headline comes with its language, so that the page can tell a screen reader which voice to use."""

from collections.abc import Iterator

from app.services.pipeline import cluster_pending, embed_pending
from tests.factories import add_article, add_source, fake_embed


def headlines(answer: object) -> Iterator[tuple[str, str]]:
    """Find every title in an answer of the API, wherever it is, with the language given next to it."""
    if isinstance(answer, list):
        for item in answer:
            yield from headlines(item)
    elif isinstance(answer, dict):
        if "title" in answer:
            yield answer["title"], answer.get("title_language") or answer["language"]
        for value in answer.values():
            yield from headlines(value)


def test_every_headline_says_its_language(client, world):
    french = {"Syrie : deux casques bleus tués", "Hommage à Ginette Kolinka"}
    ids = {
        row["title"]: row["id"]
        for row in world.execute("SELECT id, title FROM article ORDER BY id").fetchall()
    }
    events = client.get("/api/events").json()
    for title in french:
        client.put(f"/api/saved/articles/{ids[title]}")
    client.put(f"/api/saved/events/{events[0]['id']}")
    client.get(f"/api/articles/{ids['Syrie : deux casques bleus tués']}/open", follow_redirects=False)
    answers = [
        client.get(f"/api/{path}").json() for path in ("saved", "bubble", "recommendations", "welcome")
    ]
    answers += [events, *(client.get(f"/api/events/{event['id']}").json() for event in events)]
    for answer in answers:
        for title, language in headlines(answer):
            assert (title, language) == (title, "fr" if title in french else "en")
    assert {title for answer in answers for title, _ in headlines(answer)} == set(ids)


def test_a_feed_in_another_language_than_its_outlet_keeps_its_own(client, conn):
    add_source(conn, "france24", language="fr")
    add_source(conn, "france24", language="en", section="english")
    add_article(conn, "france24", "Syria: two dead", hours_ago=1, section="english")
    embed_pending(conn, fake_embed)
    cluster_pending(conn)
    event = client.get("/api/events", params={"min_sources": 1}).json()[0]
    article = client.get(f"/api/events/{event['id']}").json()["sources"][0]["articles"][0]
    assert (event["title_language"], article["language"]) == ("en", "en")
