import logging
from datetime import timedelta
from uuid import uuid4

from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from app.adapters.readers import change_password, find_account
from app.api.deps import SESSION_COOKIE
from app.domain.password import hash_password, verify_password
from app.main import app
from app.services import accounts

PASSWORD = "correct horse battery"
ACCOUNT = {"name": "Ada", "password": PASSWORD}

# What visitors may call without an account; opening an article sends them to the sign-in page.
PUBLIC = {
    "/api/health",
    "/api/welcome",
    "/api/auth/me",
    "/api/auth/sign-up",
    "/api/auth/sign-in",
    "/api/auth/sign-out",
    "/api/articles/{article_id}/open",
}


def api_routes() -> list[tuple[str, str]]:
    """Return the method and the path of every route of the API, read from its own description."""
    return [(m.upper(), path) for path, methods in app.openapi()["paths"].items() for m in methods]


def article(conn, title: str = "PSG win the cup") -> str:
    """Return an article's id from its title."""
    return str(conn.execute("SELECT id FROM article WHERE title = %s", (title,)).fetchone()["id"])


def test_every_route_needs_an_account_except_the_public_ones(visitor):
    closed = [(method, path) for method, path in api_routes() if path not in PUBLIC]
    assert len(closed) >= 10
    for method, path in closed:
        url = path.replace("{kind}", "events")
        for name in ("{event_id}", "{feed_id}", "{target_id}", "{category}"):
            url = url.replace(name, str(uuid4()))
        assert visitor.request(method, url).status_code == 401, f"{method} {path}"


def test_the_description_of_the_api_lists_every_route():
    hidden = [r.path for r in app.routes if isinstance(r, APIRoute) and not r.include_in_schema]
    assert hidden == []


def test_the_first_account_owns_the_sources_and_the_readings_made_before(visitor, world):
    world.execute("INSERT INTO reading (article_id) SELECT id FROM article WHERE title LIKE 'PSG%'")
    world.execute("INSERT INTO saved_item (article_id) SELECT id FROM article WHERE title LIKE 'Hommage%'")
    world.commit()
    response = visitor.post("/api/auth/sign-up", json=ACCOUNT)
    assert (response.status_code, response.json()) == (201, {"name": "Ada", "is_owner": True})
    assert visitor.get("/api/bubble").json()["reading_count"] == 1
    assert len(visitor.get("/api/saved").json()["articles"]) == 1

    second = TestClient(app)
    assert second.post("/api/auth/sign-up", json=ACCOUNT | {"name": "Bob"}).json()["is_owner"] is False
    assert second.get("/api/bubble").json()["reading_count"] == 0
    assert second.get("/api/saved").json() == {"events": [], "articles": []}


def test_readers_do_not_see_or_change_each_others_data(client, other, world):
    id = article(world)
    event = client.get("/api/events").json()[0]["id"]
    client.put(f"/api/saved/articles/{id}")
    client.put(f"/api/saved/events/{event}")
    client.get(f"/api/articles/{article(world, 'Hommage à Ginette Kolinka')}/open", follow_redirects=False)
    before = client.get("/api/saved").json(), client.get("/api/bubble").json()

    assert other.get("/api/saved").json() == {"events": [], "articles": []}
    assert other.get("/api/bubble").json()["reading_count"] == 0
    assert other.patch(f"/api/saved/articles/{id}", json={"read": True}).status_code == 404
    other.put(f"/api/saved/articles/{id}")
    other.put(f"/api/saved/events/{event}")
    other.get(f"/api/articles/{id}/open", follow_redirects=False)
    other.delete(f"/api/saved/events/{event}")
    assert (client.get("/api/saved").json(), client.get("/api/bubble").json()) == before
    assert [a["read_at"] is None for a in other.get("/api/saved").json()["articles"]] == [False]


def test_stories_missed_are_those_of_the_reader(client, other, world, monkeypatch):
    monkeypatch.setattr("app.api.bubble.BIG_STORY_SOURCES", 3)
    id = article(world, "Syria: UN demands inquiry")
    client.get(f"/api/articles/{id}/open", follow_redirects=False)
    assert client.get("/api/bubble").json()["missed"] == []
    assert len(other.get("/api/bubble").json()["missed"]) == 1


def test_only_the_owner_changes_the_sources(other, world):
    feed = other.get("/api/sources").json()[0]["id"]
    assert other.patch(f"/api/feeds/{feed}", json={"active": False}).status_code == 403
    assert other.post("/api/feeds/check", json={"url": "https://site.test/rss"}).status_code == 403
    assert other.post("/api/feeds", json={}).status_code == 403


def test_signing_in_out_and_in_again(visitor, conn):
    visitor.post("/api/auth/sign-up", json=ACCOUNT)
    assert visitor.get("/api/auth/me").json() == {"name": "Ada", "is_owner": True}
    token = visitor.cookies[SESSION_COOKIE]
    assert visitor.post("/api/auth/sign-out").status_code == 204
    assert SESSION_COOKIE not in visitor.cookies
    visitor.cookies.set(SESSION_COOKIE, token)
    assert visitor.get("/api/auth/me").json() is None
    visitor.cookies.clear()
    assert visitor.post("/api/auth/sign-in", json=ACCOUNT | {"name": " ADA "}).json()["name"] == "Ada"
    assert visitor.get("/api/events").status_code == 200


def test_the_cookie_is_out_of_reach_of_scripts_and_other_sites(visitor):
    cookie = visitor.post("/api/auth/sign-up", json=ACCOUNT).headers["set-cookie"]
    assert "HttpOnly" in cookie and "SameSite=lax" in cookie and "Max-Age=7776000" in cookie


def test_a_taken_name_or_a_short_password_is_refused(visitor):
    visitor.post("/api/auth/sign-up", json=ACCOUNT)
    sign_up = "/api/auth/sign-up"
    assert visitor.post(sign_up, json=ACCOUNT | {"name": "ada"}).status_code == 409
    assert visitor.post(sign_up, json={"name": "Bob", "password": "x" * 11}).status_code == 422
    assert visitor.post(sign_up, json={"name": "  ", "password": PASSWORD}).status_code == 422


def test_a_wrong_password_and_an_unknown_name_get_the_same_answer(visitor):
    visitor.post("/api/auth/sign-up", json=ACCOUNT)
    wrong = visitor.post("/api/auth/sign-in", json=ACCOUNT | {"password": "not this one"})
    unknown = visitor.post("/api/auth/sign-in", json=ACCOUNT | {"name": "Nobody"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


def test_after_five_failures_even_the_right_password_waits(visitor, monkeypatch):
    now = [0.0]
    limit = accounts.TryLimit(5, timedelta(minutes=15), clock=lambda: now[0])
    monkeypatch.setattr(accounts, "sign_in_limit", limit)
    monkeypatch.setattr(accounts, "verify_password", lambda password, _: password == PASSWORD)
    visitor.post("/api/auth/sign-up", json=ACCOUNT)
    for _ in range(5):
        bad = {"name": "ADA", "password": "wrong"}
        assert visitor.post("/api/auth/sign-in", json=bad).status_code == 401
    assert visitor.post("/api/auth/sign-in", json=ACCOUNT).status_code == 429
    now[0] = 15 * 60 + 1
    assert visitor.post("/api/auth/sign-in", json=ACCOUNT).status_code == 200


def test_an_expired_session_is_refused_and_a_visit_makes_it_last(client, conn):
    conn.execute("UPDATE reader_session SET expires_at = now() + interval '1 day'")
    conn.commit()
    client.get("/api/auth/me")
    row = conn.execute(
        "SELECT expires_at > now() + interval '89 days' AS long FROM reader_session"
    ).fetchone()
    assert row["long"]
    conn.execute("UPDATE reader_session SET expires_at = now()")
    conn.commit()
    assert client.get("/api/events").status_code == 401


def test_a_new_password_signs_the_reader_out_everywhere(client, conn):
    reader, _ = find_account(conn, "owner")
    change_password(conn, reader.id, hash_password(PASSWORD))
    assert client.get("/api/events").status_code == 401
    client.cookies.clear()
    body = {"name": "Owner", "password": PASSWORD}
    assert client.post("/api/auth/sign-in", json=body).status_code == 200


def test_the_password_and_the_token_are_neither_stored_nor_logged(visitor, conn, caplog):
    caplog.set_level(logging.DEBUG)
    visitor.post("/api/auth/sign-up", json=ACCOUNT)
    token = visitor.cookies[SESSION_COOKIE]
    reader = conn.execute("SELECT * FROM reader").fetchone()
    session = conn.execute("SELECT * FROM reader_session").fetchone()
    for text in (str(reader), str(session), caplog.text):
        assert PASSWORD not in text and token not in text


def test_passwords_are_salted_and_checked():
    first, second = hash_password("café au lait"), hash_password("café au lait")
    assert first != second
    assert verify_password("cafe\u0301 au lait", first)
    assert not verify_password("cafe au lait", first)


def test_opening_an_article_without_an_account_leads_to_the_sign_in_page_and_back(visitor, world):
    path = f"/api/articles/{article(world)}/open"
    response = visitor.get(path, follow_redirects=False)
    assert (response.status_code, response.headers["location"]) == (307, f"/sign-in?next={path}")
    assert world.execute("SELECT count(*) AS n FROM reading").fetchone()["n"] == 0
