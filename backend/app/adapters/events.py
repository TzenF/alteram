"""Event repository: reading events, their articles and the sources that did not cover them."""

from datetime import timedelta
from uuid import UUID

import psycopg

_SUMMARY_COLUMNS = """
    id, title, started_at, updated_at, source_count, article_count, countries, languages, first_source
"""


def recent_events(conn: psycopg.Connection, since: timedelta, min_sources: int, limit: int) -> list[dict]:
    """Return events active within `since`, with at least `min_sources` sources, most covered first."""
    return conn.execute(
        f"""
        SELECT {_SUMMARY_COLUMNS}
          FROM event_summary
         WHERE last_seen_at >= now() - %(since)s AND source_count >= %(min_sources)s
         ORDER BY source_count DESC, article_count DESC, updated_at DESC, id
         LIMIT %(limit)s
        """,
        {"since": since, "min_sources": min_sources, "limit": limit},
    ).fetchall()


def event_summary(conn: psycopg.Connection, event_id: UUID) -> dict | None:
    """Return one event's summary, or None if it does not exist."""
    return conn.execute(
        f"SELECT {_SUMMARY_COLUMNS} FROM event_summary WHERE id = %(id)s::uuid",
        {"id": event_id},
    ).fetchone()


def event_articles(conn: psycopg.Connection, event_id: UUID) -> list[dict]:
    """Return an event's articles with their source, earliest first."""
    return conn.execute(
        """
        SELECT a.id, a.title, a.url, article_time(a.published_at, a.first_seen_at) AS published_at,
               s.id AS source_id, s.name AS source_name, s.country::text AS country, s.language,
               s.media_type
          FROM article a JOIN source s ON s.id = a.source_id
         WHERE a.event_id = %(id)s::uuid
         ORDER BY published_at, a.id
        """,
        {"id": event_id},
    ).fetchall()


def missing_sources(conn: psycopg.Connection, event_id: UUID) -> list[dict]:
    """Return the active sources with no article in the event, flagging those whose feed is failing."""
    return conn.execute(
        """
        SELECT s.name, s.country::text AS country, s.language, s.media_type,
               s.last_error IS NOT NULL AS feed_failing
          FROM source s
         WHERE s.active
           AND NOT EXISTS (SELECT 1 FROM article a WHERE a.event_id = %(id)s::uuid AND a.source_id = s.id)
         ORDER BY s.country, s.name
        """,
        {"id": event_id},
    ).fetchall()
