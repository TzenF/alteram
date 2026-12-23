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
from app.api.schemas import EventDetail, EventSummary, Recommendations, Welcome, WelcomeHeadline
from app.api.sources import list_categories, list_feeds
from app.api.welcome import STORY_SINCE, STORY_SOURCES, get_welcome
from app.commands.withheld import WITHHELD, without_headlines
from app.domain.coverage import contrasting_headlines, two_headlines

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


def _listed_events(conn: psycopg.Connection, categories: list[str], titled: set[UUID]) -> list[EventSummary]:
    """Return the event list, completed with the top stories of each category, most covered first."""
    found = {event.id: event for event in list_events(conn)}
    for category in categories:
        for event in list_events(conn, category=category, limit=EVENTS_PER_CATEGORY):
            found.setdefault(event.id, event)
    return sorted(
        (event for event in found.values() if event.id in titled),
        key=lambda e: (-e.source_count, -e.article_count, -e.updated_at.timestamp()),
    )


def _at(events: list[EventSummary], ranks: tuple[int, ...]) -> list[UUID]:
    """Return the ids of the events at these ranks, skipping those past the end."""
    return [events[rank].id for rank in ranks if rank < len(events)]


def _headlines(conn: psycopg.Connection, event: EventDetail) -> list[UUID]:
    """Pick the headlines shown large, among the outlets whose headlines may be shown."""
    hidden = {a.id for source in event.sources if source.name in WITHHELD for a in source.articles}
    if hidden.isdisjoint(event.headlines):
        return event.headlines
    relevance, similarity = event_repo.headline_similarities(conn, event.id)
    shown = {id: score for id, score in relevance.items() if id not in hidden}
    return contrasting_headlines(shown, similarity)


def _welcome(conn: psycopg.Connection, titles: dict[UUID, dict]) -> Welcome:
    """Return the welcome page, with a title and headlines that may be shown."""
    welcome = get_welcome(conn)
    if welcome.story:
        event = event_repo.recent_events(conn, STORY_SINCE, STORY_SOURCES, limit=1)[0]["id"]
        shown = [a for a in event_repo.event_articles(conn, event) if a["source_name"] not in WITHHELD]
        welcome.story.headlines = [WelcomeHeadline(**h) for h in two_headlines(shown)]
        if event in titles:
            welcome.story.title = titles[event]["title"]
            welcome.story.title_language = titles[event]["language"]
        else:
            welcome.story = None
    return welcome


def _recommended(conn: psycopg.Connection, titled: set[UUID]) -> Recommendations:
    """Return the sample reader's recommendations, without the articles whose headline may not be shown."""
    found = get_recommendations(conn, sample_reader.SAMPLE_READER)
    found.other_sides = [
        side
        for side in found.other_sides
        if side.read.source_name not in WITHHELD and side.other.source_name not in WITHHELD
    ]
    for spot in found.blind_spots:
        spot.stories = [
            story
            for story in spot.stories
            if story.event.id in titled and not (story.article and story.article.source_name in WITHHELD)
        ]
    return found


def _details(conn: psycopg.Connection, ids: list[UUID]) -> dict[UUID, EventDetail]:
    """Return these events and those that their close stories lead to, so that no link of the demo is dead."""
    details: dict[UUID, EventDetail] = {}
    while ids:
        for id in ids:
            details[id] = get_event(conn, id)
            details[id].headlines = _headlines(conn, details[id])
        linked = [m.close_story.event_id for id in ids for m in details[id].missing_sources if m.close_story]
        ids = [id for id in dict.fromkeys(linked) if id not in details]
    return details


def build(conn: psycopg.Connection) -> dict[str, Any]:
    """Return every file of the demo, by path, as JSON data, leaving the real reader's data alone."""
    sample_reader.hide_real_reader(conn)
    categories = list_categories(conn)
    titles = event_repo.titles_without(conn, list(WITHHELD))
    listed = _listed_events(conn, [c.slug for c in categories], set(titles))

    sample_reader.add_readings(conn, SAMPLE_READINGS, SAMPLE_IGNORES)
    # The last outlet to publish, rather than the first: the saved articles then come from varied outlets.
    covered = [get_event(conn, id).sources for id in _at(listed, SAVED_ARTICLES)]
    articles = [[s for s in sources if s.name not in WITHHELD][-1].articles[0].id for sources in covered]
    sample_reader.add_saved(conn, _at(listed, SAVED_EVENTS), _at(listed, READ_EVENTS), articles)

    bubbles = {days: get_bubble(conn, sample_reader.SAMPLE_READER, days) for days in (7, 30)}
    for bubble in bubbles.values():
        bubble.missed = [event for event in bubble.missed if event.id in titles]
    recommended = _recommended(conn, set(titles))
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
        "welcome.json": _welcome(conn, titles),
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
    return without_headlines(jsonable_encoder(files), {str(id): title for id, title in titles.items()})


def write(files: dict[str, Any], folder: Path) -> None:
    """Write the files as compact JSON, replacing the previous copy."""
    (folder / "events").mkdir(parents=True, exist_ok=True)
    for old in (folder / "events").glob("*.json"):
        old.unlink()
    for path, content in files.items():
        text = json.dumps(content, ensure_ascii=False, separators=(",", ":"))
        (folder / path).write_text(text + "\n", encoding="utf-8")


def main() -> None:
    """Export the demo's data to the folder given on the command line."""
    folder = Path(sys.argv[1])
    with connect() as conn:
        # An outlet renamed since would have its headlines exported.
        unknown = set(WITHHELD) - {feed.name for feed in list_feeds(conn)}
        if unknown:
            sys.exit(f"not followed under this name: {', '.join(sorted(unknown))} (app/commands/withheld.py)")
        files = build(conn)
    write(files, folder)
    size = sum(f.stat().st_size for f in folder.rglob("*.json"))
    print(f"{len(files)} files, {size / 1_000_000:.1f} MB")


if __name__ == "__main__":
    main()
