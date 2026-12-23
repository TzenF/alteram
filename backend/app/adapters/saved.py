"""Saved items repository: the events and articles the reader keeps for later."""

from datetime import timedelta
from typing import Literal
from uuid import UUID

import psycopg

SavedKind = Literal["events", "articles"]

# Table and column of each kind: the only names that reach the SQL text.
_TARGETS: dict[SavedKind, tuple[str, str]] = {
    "events": ("event", "event_id"),
    "articles": ("article", "article_id"),
}


def save_item(conn: psycopg.Connection, reader_id: UUID, kind: SavedKind, target_id: UUID) -> bool:
    """Save an event or an article, to read again if it was read; return False if it does not exist."""
    table, column = _TARGETS[kind]
    cursor = conn.execute(
        f"""
        INSERT INTO saved_item (reader_id, {column})
        SELECT %(reader)s, id FROM {table} WHERE id = %(id)s::uuid
        ON CONFLICT ({column}, reader_id) DO UPDATE
           SET read_at = NULL,
               saved_at = CASE WHEN saved_item.read_at IS NULL THEN saved_item.saved_at ELSE now() END
        """,
        {"reader": reader_id, "id": target_id},
    )
    conn.commit()
    return cursor.rowcount == 1


def mark_item(
    conn: psycopg.Connection, reader_id: UUID, kind: SavedKind, target_id: UUID, read: bool
) -> bool:
    """Mark a saved item as read or still to read; return False if it is not saved."""
    _, column = _TARGETS[kind]
    cursor = conn.execute(
        f"""
        UPDATE saved_item SET read_at = CASE WHEN %(read)s THEN coalesce(read_at, now()) END
         WHERE reader_id = %(reader)s AND {column} = %(id)s::uuid
        """,
        {"reader": reader_id, "id": target_id, "read": read},
    )
    conn.commit()
    return cursor.rowcount == 1


def remove_item(conn: psycopg.Connection, reader_id: UUID, kind: SavedKind, target_id: UUID) -> None:
    """Forget a saved item, if it is saved."""
    _, column = _TARGETS[kind]
    conn.execute(
        f"DELETE FROM saved_item WHERE reader_id = %(reader)s AND {column} = %(id)s::uuid",
        {"reader": reader_id, "id": target_id},
    )
    conn.commit()


def saved_articles(conn: psycopg.Connection, reader_id: UUID, read_since: timedelta) -> list[dict]:
    """Return the articles to read and those read recently, with their event's coverage, last saved first."""
    return conn.execute(
        """
        SELECT a.id, a.title, a.language, a.event_id, s.name AS source_name, s.country::text AS country,
               article_time(a.published_at, a.first_seen_at) AS published_at,
               event_main_category(a.event_id) AS main_category, i.saved_at, i.read_at,
               coalesce(e.source_count, 1) AS source_count, coalesce(e.expected_count, 1) AS expected_count
          FROM saved_item i
          JOIN article a ON a.id = i.article_id
          JOIN source s ON s.id = a.source_id
          LEFT JOIN LATERAL (SELECT source_count, expected_count
                               FROM event_overview WHERE id = a.event_id) e ON true
         WHERE i.reader_id = %(reader)s
           AND (i.read_at IS NULL OR i.read_at >= now() - %(read_since)s)
         ORDER BY i.saved_at DESC, a.id
        """,
        {"reader": reader_id, "read_since": read_since},
    ).fetchall()
