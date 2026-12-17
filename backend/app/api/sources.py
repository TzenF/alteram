"""Source routes: feeds and their health, and the categories."""

from typing import Annotated

import psycopg
from fastapi import APIRouter, Depends

from app.adapters import sources as source_repo
from app.api.deps import get_conn
from app.api.schemas import Category, FeedHealth

router = APIRouter(prefix="/api", tags=["sources"])
Conn = Annotated[psycopg.Connection, Depends(get_conn)]


@router.get("/sources")
def list_feeds(conn: Conn) -> list[FeedHealth]:
    """List every feed with its outlet, categories and fetch state, to spot broken feeds."""
    return [FeedHealth(**row) for row in source_repo.feed_health(conn)]


@router.get("/categories")
def list_categories(conn: Conn) -> list[Category]:
    """List the categories in display order."""
    return [Category(**row) for row in source_repo.categories(conn)]
