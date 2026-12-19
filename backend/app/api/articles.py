"""Article routes."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import RedirectResponse

from app.adapters.readings import record_reading
from app.api.deps import Conn, find_reader
from app.domain.reader import Reader

router = APIRouter(prefix="/api/articles", tags=["articles"])


@router.get("/{article_id}/open", response_class=RedirectResponse, status_code=307)
def open_article(
    conn: Conn, reader: Annotated[Reader | None, Depends(find_reader)], article_id: UUID
) -> RedirectResponse:
    """Log that the reader opened the article, then send them to the original site."""
    if reader is None:
        # This page opens in a tab of its own: sign in first, then come back here, so the reading counts.
        return RedirectResponse(f"/sign-in?next=/api/articles/{article_id}/open", status_code=307)
    url = record_reading(conn, reader.id, article_id)
    if url is None:
        raise HTTPException(status_code=404, detail="Article not found")
    return RedirectResponse(url, status_code=307)
