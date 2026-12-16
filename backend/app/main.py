"""FastAPI application."""

from fastapi import FastAPI
from pydantic import BaseModel

from app.adapters.db import connect

app = FastAPI(title="Alteram")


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
