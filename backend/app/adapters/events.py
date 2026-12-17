"""Event repository: reading events, their articles and the sources that did not cover them."""

from datetime import timedelta
from uuid import UUID

import psycopg

_SUMMARY_COLUMNS = """
    id, title, started_at, updated_at, source_count, article_count, countries, languages, first_source,
    categories, expected_count
"""


def recent_events(
    conn: psycopg.Connection, since: timedelta, min_sources: int, limit: int, category: str | None = None
) -> list[dict]:
    """Return recent events with at least `min_sources` sources, in a category if given, by coverage."""
    return conn.execute(
        f"""
        SELECT {_SUMMARY_COLUMNS}
          FROM event_overview
         WHERE last_seen_at >= now() - %(since)s AND source_count >= %(min_sources)s
           AND (%(category)s::text IS NULL OR %(category)s = ANY(categories))
         ORDER BY source_count DESC, article_count DESC, updated_at DESC, id
         LIMIT %(limit)s
        """,
        {"since": since, "min_sources": min_sources, "limit": limit, "category": category},
    ).fetchall()


def event_summary(conn: psycopg.Connection, event_id: UUID) -> dict | None:
    """Return one event's summary, or None if it does not exist."""
    return conn.execute(
        f"SELECT {_SUMMARY_COLUMNS} FROM event_overview WHERE id = %(id)s::uuid",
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
    """Return the outlets expected to cover the event that did not, flagging those with a failing feed."""
    return conn.execute(
        """
        SELECT s.name, s.country::text AS country, s.language, s.media_type,
               EXISTS (SELECT 1 FROM feed f
                        WHERE f.source_id = s.id AND f.active AND f.last_error IS NOT NULL) AS feed_failing
          FROM expected_sources(%(id)s::uuid) x
          JOIN source s ON s.id = x.source_id
         WHERE NOT EXISTS (SELECT 1 FROM article a WHERE a.event_id = %(id)s::uuid AND a.source_id = s.id)
         ORDER BY s.country, s.name
        """,
        {"id": event_id},
    ).fetchall()


def missed_events(conn: psycopg.Connection, since: timedelta, min_sources: int, limit: int) -> list[dict]:
    """Return recent events with at least `min_sources` outlets of which the reader opened no article."""
    return conn.execute(
        f"""
        SELECT {_SUMMARY_COLUMNS}
          FROM event_overview e
         WHERE e.last_seen_at >= now() - %(since)s AND e.source_count >= %(min_sources)s
           AND NOT EXISTS (SELECT 1 FROM reading r JOIN article a ON a.id = r.article_id
                            WHERE a.event_id = e.id)
         ORDER BY e.source_count DESC, e.updated_at DESC, e.id
         LIMIT %(limit)s
        """,
        {"since": since, "min_sources": min_sources, "limit": limit},
    ).fetchall()
