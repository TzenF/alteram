"""Reading repository: what the reader opened."""

from uuid import UUID

import psycopg


def record_reading(conn: psycopg.Connection, article_id: UUID) -> str | None:
    """Log that the reader opened the article and return its URL, or None if the article does not exist."""
    row = conn.execute(
        """
        WITH target AS (SELECT id, url FROM article WHERE id = %(id)s::uuid),
             logged AS (INSERT INTO reading (article_id) SELECT id FROM target)
        SELECT url FROM target
        """,
        {"id": article_id},
    ).fetchone()
    conn.commit()
    return row["url"] if row else None
