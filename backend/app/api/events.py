"""Event routes."""

from datetime import timedelta
from typing import Annotated
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query

from app.adapters import events as event_repo
from app.api.deps import get_conn
from app.api.schemas import EventDetail, EventSummary, MissingSource, SourceCoverageOut
from app.domain.coverage import contrasting_headlines, coverage_by_source

router = APIRouter(prefix="/api/events", tags=["events"])
Conn = Annotated[psycopg.Connection, Depends(get_conn)]


@router.get("")
def list_events(
    conn: Conn,
    hours: Annotated[int, Query(ge=1, le=24 * 30)] = 48,
    min_sources: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    category: str | None = None,
    country: Annotated[str | None, Query(min_length=2, max_length=2)] = None,
    language: str | None = None,
    media_type: str | None = None,
) -> list[EventSummary]:
    """List the events active in the last `hours`, most covered first, optionally filtered."""
    where = event_repo.EventFilter(category, country.upper() if country else None, language, media_type)
    rows = event_repo.recent_events(conn, timedelta(hours=hours), min_sources, limit, where)
    return [EventSummary(**row) for row in rows]


@router.get("/{event_id}")
def get_event(conn: Conn, event_id: UUID) -> EventDetail:
    """Show an event: who covered it, in which order, and which followed sources did not."""
    summary = event_repo.event_summary(conn, event_id)
    if summary is None:
        raise HTTPException(status_code=404, detail="Event not found")
    coverage = coverage_by_source(event_repo.event_articles(conn, event_id), summary["started_at"])
    return EventDetail(
        **summary,
        sources=[SourceCoverageOut.model_validate(c, from_attributes=True) for c in coverage],
        headlines=contrasting_headlines(*event_repo.headline_similarities(conn, event_id)),
        missing_sources=[MissingSource(**row) for row in event_repo.missing_sources(conn, event_id)],
    )
