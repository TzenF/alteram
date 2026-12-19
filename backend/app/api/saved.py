"""Saved items routes: what the reader keeps for later."""

from datetime import timedelta
from uuid import UUID

from fastapi import APIRouter, HTTPException

from app.adapters import events as event_repo
from app.adapters import saved as saved_repo
from app.adapters.saved import SavedKind
from app.api.deps import Conn, CurrentReader
from app.api.schemas import SavedArticle, SavedEvent, SavedItems, SavedUpdate

router = APIRouter(prefix="/api/saved", tags=["saved"])

# How long an item stays listed once read.
READ_SINCE = timedelta(days=30)


@router.get("")
def list_saved(conn: Conn, reader: CurrentReader) -> SavedItems:
    """List the saved events and articles: those to read, and those read in the last 30 days."""
    return SavedItems(
        events=[SavedEvent(**row) for row in event_repo.saved_events(conn, reader.id, READ_SINCE)],
        articles=[SavedArticle(**row) for row in saved_repo.saved_articles(conn, reader.id, READ_SINCE)],
    )


@router.put("/{kind}/{target_id}", status_code=204)
def save(conn: Conn, reader: CurrentReader, kind: SavedKind, target_id: UUID) -> None:
    """Save an event or an article for later."""
    if not saved_repo.save_item(conn, reader.id, kind, target_id):
        raise HTTPException(status_code=404, detail="Nothing to save with this id")


@router.patch("/{kind}/{target_id}", status_code=204)
def mark(conn: Conn, reader: CurrentReader, kind: SavedKind, target_id: UUID, body: SavedUpdate) -> None:
    """Mark a saved item as read, or as still to read."""
    if not saved_repo.mark_item(conn, reader.id, kind, target_id, body.read):
        raise HTTPException(status_code=404, detail="This item is not saved")


@router.delete("/{kind}/{target_id}", status_code=204)
def remove(conn: Conn, reader: CurrentReader, kind: SavedKind, target_id: UUID) -> None:
    """Remove a saved item."""
    saved_repo.remove_item(conn, reader.id, kind, target_id)
