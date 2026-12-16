"""Source routes."""

from typing import Annotated

import psycopg
from fastapi import APIRouter, Depends

from app.adapters.sources import source_health
from app.api.deps import get_conn
from app.api.schemas import SourceHealth

router = APIRouter(prefix="/api/sources", tags=["sources"])


@router.get("")
def list_sources(conn: Annotated[psycopg.Connection, Depends(get_conn)]) -> list[SourceHealth]:
    """List every source with its fetch state, to spot broken feeds."""
    return [SourceHealth(**row) for row in source_health(conn)]
