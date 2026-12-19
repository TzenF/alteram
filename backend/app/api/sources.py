"""Source routes: feeds, their health and their management, and the categories."""

from collections.abc import AsyncIterator
from typing import Annotated
from uuid import UUID

import httpx
import psycopg
from fastapi import APIRouter, Depends, HTTPException, Response

from app.adapters import sources as source_repo
from app.adapters.feeds import fetch_feed
from app.api.deps import Conn, get_owner
from app.api.schemas import Category, FeedCheck, FeedCheckRequest, FeedCreate, FeedHealth, FeedUpdate
from app.config import settings

router = APIRouter(prefix="/api", tags=["sources"])
# The list of sources is shared by every reader: only the owner changes it.
OWNER_ONLY = [Depends(get_owner)]


async def get_http_client() -> AsyncIterator[httpx.AsyncClient]:
    """Give a request an HTTP client that fetches like the worker does."""
    headers = {"User-Agent": settings.user_agent}
    async with httpx.AsyncClient(headers=headers, timeout=20, follow_redirects=True) as client:
        yield client


@router.get("/sources")
def list_feeds(conn: Conn) -> list[FeedHealth]:
    """List every feed with its outlet, categories and fetch state, to spot broken feeds."""
    return [FeedHealth(**row) for row in source_repo.feed_health(conn)]


@router.post("/feeds/check", dependencies=OWNER_ONLY)
async def check_feed(
    body: FeedCheckRequest, client: Annotated[httpx.AsyncClient, Depends(get_http_client)]
) -> FeedCheck:
    """Try a feed address once and say what it returned, before adding it."""
    result = await fetch_feed(client, str(body.url), None, None)
    titles = [article.title for article in result.articles[:3]]
    return FeedCheck(ok=result.error is None, entries=len(result.articles), titles=titles, error=result.error)


@router.post("/feeds", status_code=201, dependencies=OWNER_ONLY)
def add_feed(conn: Conn, body: FeedCreate) -> dict[str, UUID]:
    """Add a feed to an outlet (created if new); the worker fetches it at its next round."""
    row = body.model_dump() | {"url": str(body.url), "country": body.country.upper()}
    row["outlet"] = body.outlet.strip()
    try:
        return {"id": source_repo.create_feed(conn, row)}
    except psycopg.errors.UniqueViolation:
        conn.rollback()
        raise HTTPException(status_code=409, detail="This feed is already followed") from None
    except psycopg.errors.ForeignKeyViolation:
        conn.rollback()
        raise HTTPException(status_code=422, detail="Unknown category") from None


@router.patch("/feeds/{feed_id}", status_code=204, dependencies=OWNER_ONLY)
def edit_feed(conn: Conn, feed_id: UUID, body: FeedUpdate) -> Response:
    """Activate or deactivate a feed, or change its language or categories."""
    try:
        found = source_repo.update_feed(conn, feed_id, **body.model_dump())
    except psycopg.errors.ForeignKeyViolation:
        conn.rollback()
        raise HTTPException(status_code=422, detail="Unknown category") from None
    if not found:
        raise HTTPException(status_code=404, detail="Feed not found")
    return Response(status_code=204)


@router.get("/categories")
def list_categories(conn: Conn) -> list[Category]:
    """List the categories in display order."""
    return [Category(**row) for row in source_repo.categories(conn)]
