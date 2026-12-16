"""Dependencies shared by the API routes."""

from collections.abc import Iterator

import psycopg

from app.adapters.db import connect


def get_conn() -> Iterator[psycopg.Connection]:
    """Give each request its own database connection."""
    with connect() as conn:
        yield conn
