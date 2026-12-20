"""FastAPI application."""

from fastapi import Depends, FastAPI
from pydantic import BaseModel

from app.adapters.db import connect
from app.api import articles, auth, bubble, events, recommendations, saved, sources, welcome
from app.api.deps import get_reader

app = FastAPI(title="Alteram")

# Public: signing in, the welcome page, and opening an article (which sends visitors to the sign-in page).
app.include_router(auth.router)
app.include_router(welcome.router)
app.include_router(articles.router)
# Everything else needs an account.
for module in (events, sources, bubble, recommendations, saved):
    app.include_router(module.router, dependencies=[Depends(get_reader)])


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
