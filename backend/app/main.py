"""FastAPI application."""

from fastapi import FastAPI
from pydantic import BaseModel

from app.adapters.db import connect
from app.api import articles, bubble, events, saved, sources

app = FastAPI(title="Alteram")
app.include_router(events.router)
app.include_router(articles.router)
app.include_router(sources.router)
app.include_router(bubble.router)
app.include_router(saved.router)


class Health(BaseModel):
    """Health check answer."""

    database: bool


@app.get("/api/health")
def health() -> Health:
    """Report whether the database answers."""
    try:
        with connect() as conn:
            conn.execute("SELECT 1")
        return Health(database=True)
    except Exception:
        return Health(database=False)
