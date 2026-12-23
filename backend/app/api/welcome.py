"""Welcome route: the few public figures shown to visitors who are not signed in."""

from datetime import timedelta

from fastapi import APIRouter

from app.adapters import events as event_repo
from app.adapters import sources as source_repo
from app.api.deps import Conn
from app.api.events import missing_sources
from app.api.schemas import Welcome, WelcomeHeadline, WelcomeStory
from app.domain.coverage import two_headlines

router = APIRouter(prefix="/api/welcome", tags=["welcome"])

# The story shown: the most covered of this period, if at least this many outlets ran it.
STORY_SINCE = timedelta(hours=48)
STORY_SOURCES = 3


@router.get("")
def get_welcome(conn: Conn) -> Welcome:
    """Show the most covered story of the moment, who had nothing on it, and the size of the radar."""
    stories = event_repo.recent_events(conn, STORY_SINCE, STORY_SOURCES, limit=1)
    story = None
    if stories:
        event = stories[0]
        headlines = two_headlines(event_repo.event_articles(conn, event["id"]))
        story = WelcomeStory(
            title=event["title"],
            title_language=event["title_language"],
            main_category=event["main_category"],
            source_count=event["source_count"],
            expected_count=event["expected_count"],
            missing=missing_sources(conn, event["id"]),
            headlines=[WelcomeHeadline(**h) for h in headlines],
        )
    return Welcome(story=story, **source_repo.radar_size(conn))
