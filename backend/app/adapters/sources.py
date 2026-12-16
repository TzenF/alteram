"""Source repository: the feeds we follow and their fetch state."""

from dataclasses import dataclass
from datetime import timedelta
from uuid import UUID

import psycopg


@dataclass(frozen=True)
class Source:
    """A followed feed, with what is needed to fetch it politely."""

    id: UUID
    name: str
    feed_url: str
    language: str
    etag: str | None
    last_modified: str | None


def upsert_sources(conn: psycopg.Connection, rows: list[dict[str, str]]) -> int:
    """Insert or update sources by name (feed URL and metadata); return how many rows were written."""
    with conn.cursor() as cur:
        for row in rows:
            cur.execute(
                """
                INSERT INTO source (name, feed_url, country, language, media_type)
                VALUES (%(name)s, %(feed_url)s, %(country)s, %(language)s, %(media_type)s)
                ON CONFLICT (name) DO UPDATE
                   SET feed_url = EXCLUDED.feed_url, country = EXCLUDED.country,
                       language = EXCLUDED.language, media_type = EXCLUDED.media_type
                """,
                row,
            )
    conn.commit()
    return len(rows)


def due_sources(conn: psycopg.Connection, interval: timedelta) -> list[Source]:
    """Return the active sources never fetched, or not fetched for at least the interval."""
    rows = conn.execute(
        """
        SELECT id, name, feed_url, language, etag, last_modified
          FROM source
         WHERE active AND (last_fetched_at IS NULL OR last_fetched_at <= now() - %(interval)s)
         ORDER BY name
        """,
        {"interval": interval},
    ).fetchall()
    return [Source(**row) for row in rows]


def record_fetch(
    conn: psycopg.Connection,
    source_id: UUID,
    *,
    etag: str | None,
    last_modified: str | None,
    error: str | None,
) -> None:
    """Store the outcome of a fetch: cache validators on success, the error message otherwise."""
    conn.execute(
        """
        UPDATE source
           SET last_fetched_at = now(),
               last_error = %(error)s,
               etag = CASE WHEN %(error)s::text IS NULL THEN %(etag)s ELSE etag END,
               last_modified = CASE WHEN %(error)s::text IS NULL THEN %(last_modified)s ELSE last_modified END
         WHERE id = %(id)s::uuid
        """,
        {"id": source_id, "etag": etag, "last_modified": last_modified, "error": error},
    )


def source_health(conn: psycopg.Connection) -> list[dict]:
    """Return every source with its fetch state and how many articles it brought in the last 24 hours."""
    return conn.execute(
        """
        SELECT s.id, s.name, s.country::text AS country, s.language, s.media_type, s.active,
               s.last_fetched_at, s.last_error,
               (SELECT count(*) FROM article a
                 WHERE a.source_id = s.id AND a.first_seen_at >= now() - interval '24 hours') AS articles_24h
          FROM source s
         ORDER BY s.name
        """
    ).fetchall()
