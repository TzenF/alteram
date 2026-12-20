"""Bubble route: indicators on the reader's own reading."""

from dataclasses import asdict
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Query

from app.adapters import bubble as bubble_repo
from app.adapters import events as event_repo
from app.api.deps import Conn, CurrentReader
from app.api.schemas import Bubble, EventSummary, OutletReadingOut, ShareOut
from app.domain.bubble import compare, diversity, split_outlets, top_outlets

router = APIRouter(prefix="/api/bubble", tags=["bubble"])

# A "big story" for "missed big stories": covered by at least this many outlets.
BIG_STORY_SOURCES = 5


@router.get("")
def get_bubble(
    conn: Conn,
    reader: CurrentReader,
    days: Annotated[int, Query(ge=1, le=90)] = 7,
) -> Bubble:
    """Show the last `days` of reading, compared with what was available, and the big stories missed."""
    since = timedelta(days=days)
    read = bubble_repo.reading_profile(conn, reader.id, since)
    available = bubble_repo.available_profile(conn, since)
    per_outlet = {name: int(n) for name, n in read.get("outlet", {}).items()}
    followed = bubble_repo.followed_outlets(conn)
    opened, not_opened = split_outlets(per_outlet, followed)

    def shares(dimension: str) -> list[ShareOut]:
        """Compare readings and available articles along one dimension."""
        pairs = compare(read.get(dimension, {}), available.get(dimension, {}))
        return [ShareOut(**asdict(share), under_read=share.under_read) for share in pairs]

    missed = event_repo.missed_events(conn, reader.id, since, BIG_STORY_SOURCES, limit=10)
    return Bubble(
        days=days,
        reading_count=sum(per_outlet.values()),
        opened=opened,
        not_opened=not_opened,
        diversity=diversity(list(per_outlet.values()), len(followed)),
        top_outlets=[OutletReadingOut(**asdict(o)) for o in top_outlets(per_outlet)],
        categories=shares("category"),
        countries=shares("country"),
        languages=shares("language"),
        media_types=shares("media_type"),
        missed=[EventSummary(**row) for row in missed],
    )
