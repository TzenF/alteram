"""Event repository: reading events, their articles and the sources that did not cover them."""

from dataclasses import asdict, dataclass
from datetime import timedelta
from uuid import UUID

import psycopg

_SUMMARY_COLUMNS = """
    id, title, started_at, updated_at, source_count, article_count, countries, languages,
    categories, event_main_category(id) AS main_category, expected_count,
    event_title_language(id) AS title_language
"""


@dataclass(frozen=True)
class EventFilter:
    """Filters on the event list: a category, and the country, language or media type of an outlet."""

    category: str | None = None
    country: str | None = None
    language: str | None = None
    media_type: str | None = None


def recent_events(
    conn: psycopg.Connection, since: timedelta, min_sources: int, limit: int, where: EventFilter | None = None
) -> list[dict]:
    """Return recent stories (not themes) with at least `min_sources` sources, by coverage."""
    # Country, language and media type keep an event if one of its articles matches them all (the language is
    # the article's, the country and the media type its outlet's).
    where = where or EventFilter()
    return conn.execute(
        f"""
        SELECT {_SUMMARY_COLUMNS}
          FROM event_overview e
         WHERE e.last_seen_at >= now() - %(since)s AND e.source_count >= %(min_sources)s
           AND NOT is_theme(e.id)
           AND (%(category)s::text IS NULL OR %(category)s = ANY(e.categories))
           AND (%(country)s::text IS NULL AND %(language)s::text IS NULL AND %(media_type)s::text IS NULL
                OR EXISTS (SELECT 1 FROM article a JOIN source s ON s.id = a.source_id
                            WHERE a.event_id = e.id
                              AND (%(country)s::text IS NULL OR s.country = %(country)s)
                              AND (%(language)s::text IS NULL OR a.language = %(language)s)
                              AND (%(media_type)s::text IS NULL OR s.media_type = %(media_type)s)))
         ORDER BY e.source_count DESC, e.article_count DESC, e.updated_at DESC, e.id
         LIMIT %(limit)s
        """,
        {"since": since, "min_sources": min_sources, "limit": limit, **asdict(where)},
    ).fetchall()


def filter_values(conn: psycopg.Connection, event_ids: list[UUID]) -> dict[UUID, list[list[str]]]:
    """Return, for each event, the country, language and media type of its articles (used by the filters)."""
    rows = conn.execute(
        """
        SELECT a.event_id, json_agg(DISTINCT jsonb_build_array(s.country, a.language, s.media_type)) AS values
          FROM article a JOIN source s ON s.id = a.source_id
         WHERE a.event_id = ANY(%(ids)s::uuid[])
         GROUP BY a.event_id
        """,
        {"ids": event_ids},
    ).fetchall()
    return {row["event_id"]: row["values"] for row in rows}


def event_summary(conn: psycopg.Connection, event_id: UUID) -> dict | None:
    """Return one event's summary, or None if it does not exist."""
    return conn.execute(
        f"SELECT {_SUMMARY_COLUMNS} FROM event_overview WHERE id = %(id)s::uuid",
        {"id": event_id},
    ).fetchone()


def titles_without(conn: psycopg.Connection, outlets: list[str]) -> dict[UUID, dict]:
    """Give each event its title without these outlets; an event that only they ran is left out."""
    # Same choice as event_summary: the article closest to the event's centroid.
    rows = conn.execute(
        """
        SELECT DISTINCT ON (a.event_id) a.event_id, a.title, a.language
          FROM article a
          JOIN event e ON e.id = a.event_id
          JOIN article_embedding ae ON ae.article_id = a.id AND ae.model = e.model
          JOIN source s ON s.id = a.source_id
         WHERE s.name <> ALL(%(outlets)s::text[])
         ORDER BY a.event_id, ae.embedding <=> e.centroid, a.id
        """,
        {"outlets": outlets},
    ).fetchall()
    return {row["event_id"]: {"title": row["title"], "language": row["language"]} for row in rows}


def event_articles(conn: psycopg.Connection, event_id: UUID) -> list[dict]:
    """Return an event's articles with their source, earliest first."""
    return conn.execute(
        """
        SELECT a.id, a.title, a.url, a.language,
               article_time(a.published_at, a.first_seen_at) AS published_at,
               s.id AS source_id, s.name AS source_name, s.country::text AS country, s.media_type
          FROM article a JOIN source s ON s.id = a.source_id
         WHERE a.event_id = %(id)s::uuid
         ORDER BY published_at, a.id
        """,
        {"id": event_id},
    ).fetchall()


def headline_similarities(
    conn: psycopg.Connection, event_id: UUID
) -> tuple[dict[UUID, float], dict[tuple[UUID, UUID], float]]:
    """Compare each outlet's first article with the event (earliest first), then with every other one."""
    firsts = """
        WITH firsts AS (
            SELECT DISTINCT ON (a.source_id) a.id, ae.embedding, e.centroid,
                   article_time(a.published_at, a.first_seen_at) AS time
              FROM article a
              JOIN event e ON e.id = a.event_id
              JOIN article_embedding ae ON ae.article_id = a.id AND ae.model = e.model
             WHERE a.event_id = %(id)s::uuid
             ORDER BY a.source_id, time, a.id
        )
    """
    relevance = conn.execute(
        firsts + "SELECT id, 1 - (embedding <=> centroid) AS score FROM firsts ORDER BY time, id",
        {"id": event_id},
    ).fetchall()
    pairs = conn.execute(
        firsts
        + """
        SELECT x.id AS a, y.id AS b, 1 - (x.embedding <=> y.embedding) AS score
          FROM firsts x JOIN firsts y ON y.id <> x.id
        """,
        {"id": event_id},
    ).fetchall()
    return {r["id"]: r["score"] for r in relevance}, {(p["a"], p["b"]): p["score"] for p in pairs}


def missing_sources(
    conn: psycopg.Connection, event_id: UUID, min_similarity: float, window: timedelta
) -> list[dict]:
    """Return the outlets expected to cover the event that did not, with any close story they ran."""
    return conn.execute(
        """
        SELECT s.name, s.country::text AS country, s.language, s.media_type,
               EXISTS (SELECT 1 FROM feed f
                        WHERE f.source_id = s.id AND f.active AND f.last_error IS NOT NULL) AS feed_failing,
               close.story AS close_story
          FROM expected_sources(%(id)s::uuid) x
          JOIN source s ON s.id = x.source_id
          JOIN event e ON e.id = %(id)s::uuid
          LEFT JOIN LATERAL (
                SELECT json_build_object('event_id', a.event_id, 'title', a.title,
                                         'language', a.language) AS story
                  FROM article a
                  JOIN article_embedding ae ON ae.article_id = a.id AND ae.model = e.model
                 WHERE a.source_id = s.id AND a.event_id IS NOT NULL
                   AND article_time(a.published_at, a.first_seen_at)
                       BETWEEN e.first_seen_at - %(window)s::interval
                           AND e.last_seen_at + %(window)s::interval
                   AND 1 - (ae.embedding <=> e.centroid) >= %(min_similarity)s
                 ORDER BY ae.embedding <=> e.centroid, a.id
                 LIMIT 1
          ) close ON true
         WHERE NOT EXISTS (SELECT 1 FROM article a WHERE a.event_id = %(id)s::uuid AND a.source_id = s.id)
         ORDER BY s.country, s.name
        """,
        {"id": event_id, "min_similarity": min_similarity, "window": window},
    ).fetchall()


def missed_events(
    conn: psycopg.Connection, reader_id: UUID, since: timedelta, min_sources: int, limit: int
) -> list[dict]:
    """Return recent stories (not themes) of `min_sources` outlets or more that the reader did not open."""
    return conn.execute(
        f"""
        SELECT {_SUMMARY_COLUMNS}
          FROM event_overview e
         WHERE e.last_seen_at >= now() - %(since)s AND e.source_count >= %(min_sources)s
           AND NOT is_theme(e.id)
           AND NOT EXISTS (SELECT 1 FROM reading r JOIN article a ON a.id = r.article_id
                            WHERE r.reader_id = %(reader)s AND a.event_id = e.id)
         ORDER BY e.source_count DESC, e.updated_at DESC, e.id
         LIMIT %(limit)s
        """,
        {"reader": reader_id, "since": since, "min_sources": min_sources, "limit": limit},
    ).fetchall()


def saved_events(conn: psycopg.Connection, reader_id: UUID, read_since: timedelta) -> list[dict]:
    """Return the saved events to read and those read recently, the last saved first."""
    return conn.execute(
        f"""
        SELECT s.*, i.saved_at, i.read_at
          FROM saved_item i
          CROSS JOIN LATERAL (SELECT {_SUMMARY_COLUMNS} FROM event_overview e WHERE e.id = i.event_id) s
         WHERE i.reader_id = %(reader)s
           AND (i.read_at IS NULL OR i.read_at >= now() - %(read_since)s)
         ORDER BY i.saved_at DESC, s.id
        """,
        {"reader": reader_id, "read_since": read_since},
    ).fetchall()
