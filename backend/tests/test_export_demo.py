import json
from pathlib import Path

import psycopg
import pytest

from app.commands import export_demo
from app.commands.check_demo import problems
from app.commands.export_demo import build, write
from app.commands.withheld import NOTICE, WITHHELD


@pytest.fixture
def sample(monkeypatch: pytest.MonkeyPatch) -> None:
    """Give the sample reader outlets and ranks that exist in the small test world."""
    monkeypatch.setattr(export_demo, "SAMPLE_READINGS", {"rfi": 2, "unknown": 3})
    monkeypatch.setattr(export_demo, "SAVED_EVENTS", (0, 99))
    monkeypatch.setattr(export_demo, "READ_EVENTS", (1,))
    monkeypatch.setattr(export_demo, "SAVED_ARTICLES", (0,))


def test_files_have_the_same_content_as_the_api(client, world, sample, tmp_path: Path):
    events = client.get("/api/events").json()
    detail = client.get(f"/api/events/{events[0]['id']}").json()
    write(build(world), tmp_path)

    def read(path: str):
        """Read one of the files written."""
        return json.loads((tmp_path / path).read_text())

    assert {e["id"] for e in read("events.json")} == {e["id"] for e in events}
    assert read("events.json")[0] == events[0]
    assert read(f"events/{events[0]['id']}.json") == detail
    assert read("sources.json") == client.get("/api/sources").json()
    assert read("categories.json") == client.get("/api/categories").json()
    assert sorted(read("filters.json")[events[0]["id"]]) == [
        ["FR", "fr", "newspaper"],
        ["GB", "en", "newspaper"],
        ["US", "en", "newspaper"],
    ]


def test_the_real_reader_is_neither_exported_nor_changed(client, world, sample):
    real = world.execute("SELECT id FROM article WHERE title = 'PSG win the cup'").fetchone()["id"]
    client.put(f"/api/saved/articles/{real}")
    client.get(f"/api/articles/{real}/open", follow_redirects=False)
    client.put("/api/recommendations/declined/sport")
    tables = [f"SELECT * FROM public.{name}" for name in ("reading", "saved_item", "declined_category")]
    before = [world.execute(query).fetchall() for query in tables]
    files = build(world)
    assert files["bubble-7.json"]["opened"] == ["rfi"]
    assert files["bubble-7.json"]["reading_count"] == 2
    recommended = files["recommendations.json"]
    assert (recommended["reading_count"], recommended["declined"]) == (2, [])
    assert recommended["other_sides"][0]["read"]["source_name"] == "rfi"
    assert f"events/{recommended['other_sides'][0]['event_id']}.json" in files
    saved = files["saved.json"]["items"]
    assert [e["read_at"] is None for e in saved["events"]] == [True, False]
    assert str(real) not in [a["id"] for a in saved["articles"]]
    assert [world.execute(query).fetchall() for query in tables] == before


def test_withheld_headlines_are_nowhere_but_the_outlet_still_counts(client, world, sample, monkeypatch):
    syria = client.get("/api/events").json()[0]
    ours = world.execute(
        "SELECT a.title, a.url FROM article a JOIN source s ON s.id = a.source_id WHERE s.name = 'bbc'"
    ).fetchall()
    monkeypatch.setitem(WITHHELD, "bbc", "https://bbc.example/")
    files = build(world)
    text = json.dumps(files, ensure_ascii=False)
    assert not [a for a in ours if a["title"] in text or a["url"] in text]
    event = files[f"events/{syria['id']}.json"]
    assert (event["source_count"], len(event["sources"])) == (3, 3)
    bbc = next(s for s in event["sources"] if s["name"] == "bbc")
    assert [(a["title"], a["url"]) for a in bbc["articles"]] == [(NOTICE, "https://bbc.example/")]
    assert {a["id"] for a in bbc["articles"]}.isdisjoint(event["headlines"])
    # "PSG win the cup" was told by this outlet alone: nothing is left to show.
    assert len(files["events.json"]) == 2
    assert files["welcome.json"]["story"]["title"] == files["events.json"][0]["title"] != NOTICE


def test_the_database_refuses_any_other_write_during_the_export(world, sample, monkeypatch):
    def write_something(conn: psycopg.Connection, *_: object) -> None:
        """Try to change a real table."""
        conn.execute("DELETE FROM public.reading")

    monkeypatch.setattr(export_demo.sample_reader, "add_readings", write_something)
    with pytest.raises(psycopg.errors.ReadOnlySqlTransaction):
        build(world)


def test_a_new_copy_replaces_the_previous_one(world, sample, tmp_path: Path):
    files = build(world)
    (tmp_path / "events").mkdir()
    (tmp_path / "events" / "old.json").write_text("{}")
    write(files, tmp_path)
    assert not (tmp_path / "events" / "old.json").exists()
    assert not any("excerpt" in path.read_text() for path in tmp_path.rglob("*.json"))


def test_a_copy_older_than_the_api_is_refused(world, sample, tmp_path: Path):
    write(build(world), tmp_path)
    assert list(problems(tmp_path)) == []
    file = next((tmp_path / "events").glob("*.json"))
    event = json.loads(file.read_text())
    del event["title_language"]
    file.write_text(json.dumps(event))
    (tmp_path / "welcome.json").unlink()
    assert list(problems(tmp_path)) == [
        "welcome.json: missing",
        f"events/{file.name}: title_language: Field required",
    ]
