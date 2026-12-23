"""Write the online demo's data: a frozen copy of what the API answers, seen by a made-up reader.

Usage: python -m app.commands.export_demo <folder>   (see `make export-demo`)
"""

import json
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from uuid import UUID

import psycopg
from fastapi.encoders import jsonable_encoder

from app.adapters import events as event_repo
from app.adapters import sample_reader
from app.adapters.db import connect
from app.api.bubble import get_bubble
from app.api.events import get_event, list_events
from app.api.recommendations import get_recommendations
from app.api.saved import list_saved
from app.api.schemas import EventDetail, EventSummary
from app.api.sources import list_categories, list_feeds
from app.api.welcome import get_welcome

# What the sample reader opened: many articles from a few outlets, so that the bubble has something to show.
SAMPLE_READINGS = {
    "The Guardian": 15,
    "Le Monde": 11,
    "BBC News": 8,
    "Libération": 6,
    "The Verge": 5,
    "Numerama": 4,
    "franceinfo": 3,
    "Télérama": 3,
    "RFI": 2,
}

# The category they never open: "What you hardly read" then has a topic to show.
SAMPLE_IGNORES = "sport"

# What the sample reader kept, as ranks in the event list: stories to read, stories read, articles to read.
SAVED_EVENTS = (3, 8, 16)
READ_EVENTS = (5, 11)
SAVED_ARTICLES = (1, 10, 17)

# Stories listed for each category on top of the general list, so that small categories do not look empty.
EVENTS_PER_CATEGORY = 15


def _listed_events(conn: psycopg.Connection, categories: list[str]) -> list[EventSummary]:
    """Return the event list, completed with the top stories of each category, most covered first."""
    found = {event.id: event for event in list_events(conn)}
    for category in categories:
        for event in list_events(conn, category=category, limit=EVENTS_PER_CATEGORY):
            found.setdefault(event.id, event)
    return sorted(
        found.values(), key=lambda e: (-e.source_count, -e.article_count, -e.updated_at.timestamp())
    )


def _at(events: list[EventSummary], ranks: tuple[int, ...]) -> list[UUID]:
    """Return the ids of the events at these ranks, skipping those past the end."""
    return [events[rank].id for rank in ranks if rank < len(events)]


def _details(conn: psycopg.Connection, ids: list[UUID]) -> dict[UUID, EventDetail]:
    """Return these events and those that their close stories lead to, so that no link of the demo is dead."""
    details: dict[UUID, EventDetail] = {}
    while ids:
        for id in ids:
            details[id] = get_event(conn, id)
        linked = [m.close_story.event_id for id in ids for m in details[id].missing_sources if m.close_story]
        ids = [id for id in dict.fromkeys(linked) if id not in details]
    return details


def build(conn: psycopg.Connection) -> dict[str, Any]:
    """Return every file of the demo, by path, without reading or writing the real reader's data."""
    sample_reader.hide_real_reader(conn)
    categories = list_categories(conn)
    listed = _listed_events(conn, [c.slug for c in categories])

    sample_reader.add_readings(conn, SAMPLE_READINGS, SAMPLE_IGNORES)
    # The last outlet to publish, rather than the first: the saved articles then come from varied outlets.
    articles = [get_event(conn, id).sources[-1].articles[0].id for id in _at(listed, SAVED_ARTICLES)]
    sample_reader.add_saved(conn, _at(listed, SAVED_EVENTS), _at(listed, READ_EVENTS), articles)

    bubbles = {days: get_bubble(conn, sample_reader.SAMPLE_READER, days) for days in (7, 30)}
    recommended = get_recommendations(conn, sample_reader.SAMPLE_READER)
    shown = [
        *(event.id for bubble in bubbles.values() for event in bubble.missed),
        *(side.event_id for side in recommended.other_sides),
        *(story.event.id for spot in recommended.blind_spots for story in spot.stories),
    ]
    details = _details(conn, list(dict.fromkeys([*(e.id for e in listed), *shown])))
    urls = {a.id: a.url for d in details.values() for s in d.sources for a in s.articles}
    saved = list_saved(conn, sample_reader.SAMPLE_READER)
    files = {
        "meta.json": {"taken_at": datetime.now(UTC).replace(microsecond=0)},
        "categories.json": categories,
        "sources.json": list_feeds(conn),
        "welcome.json": get_welcome(conn),
        "events.json": listed,
        "filters.json": event_repo.filter_values(conn, [event.id for event in listed]),
        "saved.json": {
            "items": saved,
            "urls": {id: urls[id] for id in articles},
        },
        "recommendations.json": recommended,
        **{f"bubble-{days}.json": bubble for days, bubble in bubbles.items()},
        **{f"events/{id}.json": detail for id, detail in details.items()},
    }
    conn.rollback()
    return files


def write(files: dict[str, Any], folder: Path) -> None:
    """Write the files as compact JSON, replacing the previous copy."""
    (folder / "events").mkdir(parents=True, exist_ok=True)
    for old in (folder / "events").glob("*.json"):
        old.unlink()
    for path, content in files.items():
        text = json.dumps(jsonable_encoder(content), ensure_ascii=False, separators=(",", ":"))
        (folder / path).write_text(text + "\n", encoding="utf-8")


def main() -> None:
    """Export the demo's data to the folder given on the command line."""
    folder = Path(sys.argv[1])
    with connect() as conn:
        files = build(conn)
    write(files, folder)
    size = sum(f.stat().st_size for f in folder.rglob("*.json"))
    print(f"{len(files)} files, {size / 1_000_000:.1f} MB")


if __name__ == "__main__":
    main()
