"""PostgreSQL connections."""

import psycopg
from psycopg.rows import dict_row

from app.config import settings


def connect(url: str | None = None) -> psycopg.Connection:
    """Open a connection that returns rows as dictionaries."""
    return psycopg.connect(url or settings.database_url, row_factory=dict_row)
