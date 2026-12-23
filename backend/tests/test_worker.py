"""One whole round of the worker, and what it does when a part of it is down."""

import asyncio
from collections import Counter
from contextlib import nullcontext

import httpx
import pytest

from app.adapters import ollama
from app.services import pipeline
from app.worker import main as worker
from tests.factories import add_article, add_source, fake_embed

RSS = b"""<?xml version="1.0"?><rss version="2.0"><channel>
<item><title>Syria: two dead</title><link>https://alpha.test/1</link></item></channel></rss>"""


@pytest.fixture
def run_round(conn, monkeypatch):
    """Return a function that runs one round on the test database, with this network and no pause."""
    monkeypatch.setattr(pipeline, "RETRY_PAUSE_SECONDS", 0)
    monkeypatch.setattr(worker, "connect", lambda: nullcontext(conn))
    monkeypatch.setattr(ollama, "embed", fake_embed)

    def run(handler) -> None:
        async def once():
            async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
                await worker.run_once(client)

        asyncio.run(once())

    return run


def grouped(conn) -> dict[str, bool]:
    """Tell, for each article, whether it has an event."""
    rows = conn.execute("SELECT title, event_id IS NOT NULL AS done FROM article").fetchall()
    return {row["title"]: row["done"] for row in rows}


def test_a_round_fetches_embeds_and_groups(conn, run_round):
    add_source(conn, "alpha")
    run_round(lambda request: httpx.Response(200, content=RSS))
    assert grouped(conn) == {"Syria: two dead": True}


def test_without_the_model_what_is_ready_is_still_grouped_and_the_rest_waits(conn, run_round, monkeypatch):
    add_source(conn, "alpha")
    add_article(conn, "alpha", "PSG win the cup", hours_ago=1)
    pipeline.embed_pending(conn, fake_embed)

    def down(texts):
        raise httpx.ConnectError("Ollama is down")

    monkeypatch.setattr(ollama, "embed", down)
    run_round(lambda request: httpx.Response(200, content=RSS))
    assert grouped(conn) == {"PSG win the cup": True, "Syria: two dead": False}
    # Back again, the next round catches up.
    monkeypatch.setattr(ollama, "embed", fake_embed)
    run_round(lambda request: pytest.fail("a recently fetched feed was fetched again"))
    assert grouped(conn) == {"PSG win the cup": True, "Syria: two dead": True}


def test_a_feed_that_does_not_answer_is_asked_once_more_and_does_not_stop_the_round(conn, run_round):
    for name in ("alpha", "beta", "gamma"):
        add_source(conn, name)
    asked = Counter()

    def handler(request):
        host = request.url.host
        asked[host] += 1
        if host == "beta.test" or (host == "alpha.test" and asked[host] == 1):
            raise httpx.ConnectTimeout("")
        return httpx.Response(200, content=RSS) if host == "alpha.test" else httpx.Response(403)

    run_round(handler)
    # A refusal is an answer: asking again at once would be rude.
    assert asked == {"alpha.test": 2, "beta.test": 2, "gamma.test": 1}
    assert grouped(conn) == {"Syria: two dead": True}
    rows = conn.execute(
        "SELECT s.name, f.last_error FROM feed f JOIN source s ON s.id = f.source_id"
    ).fetchall()
    errors = {row["name"]: row["last_error"] for row in rows}
    assert errors["alpha"] is None and "ConnectTimeout" in errors["beta"] and "403" in errors["gamma"]
