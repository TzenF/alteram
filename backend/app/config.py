"""Settings read from the environment."""

import os
from dataclasses import dataclass
from datetime import timedelta


@dataclass(frozen=True)
class Settings:
    """Runtime settings of the API and the worker."""

    database_url: str = os.environ.get("DATABASE_URL", "postgresql://alteram:alteram@db:5432/alteram")
    ollama_url: str = os.environ.get("OLLAMA_URL", "http://ollama:11434")
    embedding_model: str = os.environ.get("EMBEDDING_MODEL", "bge-m3")
    # Grouping rule, chosen in the clustering spike (spikes/README.md).
    event_threshold: float = 0.70
    # Minimum average similarity with the event's articles: keeps loose events from becoming catch-alls.
    event_cohesion: float = 0.60
    event_window: timedelta = timedelta(hours=72)
    fetch_interval: timedelta = timedelta(minutes=15)
    user_agent: str = "alteram/0.1 (personal RSS reader)"
    # Off in development, which has no HTTPS: the browser would not send the cookie back.
    session_cookie_secure: bool = os.environ.get("SESSION_COOKIE_SECURE", "false").lower() == "true"


settings = Settings()
