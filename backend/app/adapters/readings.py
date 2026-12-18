"""Reading repository: what the reader opened."""

from uuid import UUID

import psycopg


def record_reading(conn: psycopg.Connection, article_id: UUID) -> str | None:
    """Log that the reader opened the article, mark it read if saved, return its URL (None if unknown)."""
    row = conn.execute(
        """
        WITH target AS (SELECT id, url FROM article WHERE id = %(id)s::uuid),
             logged AS (INSERT INTO reading (article_id) SELECT id FROM target),
             done AS (UPDATE saved_item SET read_at = now()
                       WHERE article_id = %(id)s::uuid AND read_at IS NULL)
        SELECT url FROM target
        """,
        {"id": article_id},
    ).fetchone()
    conn.commit()
    return row["url"] if row else None
