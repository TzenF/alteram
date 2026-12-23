"""Recommendation routes: what to open to leave one's bubble."""

from dataclasses import asdict
from datetime import timedelta
from typing import Any

from fastapi import APIRouter, HTTPException

from app.adapters import bubble as bubble_repo
from app.adapters import events as event_repo
from app.adapters import recommendations as repo
from app.api.deps import Conn, CurrentReader
from app.api.schemas import (
    BlindSpotOut,
    EventSummary,
    OtherSide,
    ReadArticle,
    Recommendations,
    SuggestedArticle,
    SuggestedStory,
    ThresholdOut,
)
from app.domain.bubble import compare
from app.domain.recommendations import (
    ELSEWHERE,
    BlindSpot,
    blind_spots,
    group_countries,
    other_sides,
    pick_stories,
    thresholds,
    topics,
)

router = APIRouter(prefix="/api/recommendations", tags=["recommendations"])

PERIOD = timedelta(days=30)
READ_SINCE = timedelta(days=7)
STORIES_SINCE = timedelta(hours=48)
OTHER_SIDES = 3
BLIND_SPOTS = 3
STORIES = 2


def _stories(
    conn: Conn, reader: CurrentReader, spots: list[BlindSpot], outlets: dict[str, int], main: list[str]
) -> list[BlindSpotOut]:
    """Give each blind spot its most covered unread stories, none twice."""
    unread = repo.unread_stories(conn, reader.id, STORIES_SINCE) if spots else []
    taken: set[Any] = set()
    found = []
    for spot in spots:
        articles: dict[Any, dict] = {}
        rows = [row for row in unread if row["main_category"] == spot.key]
        if spot.kind == "country":
            countries = [c for c in outlets if c not in main] if spot.key == ELSEWHERE else [spot.key]
            ids = [row["id"] for row in unread]
            articles = repo.articles_from(conn, reader.id, ids, countries, PERIOD)
            rows = [{"id": i, "source_name": articles[i]["source_name"]} for i in ids if i in articles]
        stories = [
            SuggestedStory(
                event=EventSummary(**event_repo.event_summary(conn, row["id"])),
                article=SuggestedArticle(**articles[row["id"]]) if articles else None,
            )
            for row in pick_stories(rows, taken, STORIES)
        ]
        found.append(BlindSpotOut(**asdict(spot), stories=stories))
    return found


@router.get("")
def get_recommendations(conn: Conn, reader: CurrentReader) -> Recommendations:
    """Suggest the other side of the stories read, and stories on what the reader hardly reads."""
    read = bubble_repo.reading_profile(conn, reader.id, PERIOD)
    available = bubble_repo.available_profile(conn, PERIOD)
    outlets = repo.outlets_per_country(conn)
    declined = repo.declined_categories(conn, reader.id)

    places = compare(
        group_countries(read.get("country", {}), outlets),
        group_countries(available.get("country", {}), outlets),
    )
    subjects = topics(compare(read.get("category", {}), available.get("category", {})), set(declined))
    shares = {"category": subjects, "country": places}
    main = [s.key for s in places if s.key != ELSEWHERE]
    spots = blind_spots(shares, BLIND_SPOTS)

    return Recommendations(
        reading_count=int(sum(read.get("outlet", {}).values())),
        other_sides=[
            OtherSide(
                event_id=row["event_id"],
                main_category=row["main_category"],
                read=ReadArticle(
                    title=row["read_title"], language=row["read_language"], source_name=row["read_source"]
                ),
                other=SuggestedArticle(**{k: row[k] for k in SuggestedArticle.model_fields}),
            )
            for row in other_sides(repo.other_outlets(conn, reader.id, READ_SINCE, PERIOD), OTHER_SIDES)
        ],
        blind_spots=_stories(conn, reader, spots, outlets, main),
        thresholds=[ThresholdOut(**asdict(t)) for t in thresholds(shares)],
        main_countries=main,
        declined=declined,
    )


@router.put("/declined/{category}", status_code=204)
def decline(conn: Conn, reader: CurrentReader, category: str) -> None:
    """Stop recommending a topic."""
    if not repo.decline_category(conn, reader.id, category):
        raise HTTPException(status_code=404, detail="Unknown category")


@router.delete("/declined/{category}", status_code=204)
def accept(conn: Conn, reader: CurrentReader, category: str) -> None:
    """Recommend a topic again."""
    repo.accept_category(conn, reader.id, category)
