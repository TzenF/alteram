"""Recommendation repository: other outlets' articles on what was read, unread stories, declined topics."""

from datetime import timedelta
from uuid import UUID

import psycopg


def other_outlets(
    conn: psycopg.Connection, reader_id: UUID, read_since: timedelta, unopened_since: timedelta
) -> list[dict]:
    """Return, for each story read, the closest article of each outlet not opened; last story read first."""
    return conn.execute(
        """
        WITH mine AS (
            SELECT DISTINCT ON (a.event_id) a.event_id, a.id AS article_id, a.title, a.language, r.opened_at,
                   s.name AS source_name, s.country
              FROM reading r JOIN article a ON a.id = r.article_id JOIN source s ON s.id = a.source_id
             WHERE r.reader_id = %(reader)s AND r.opened_at >= now() - %(read_since)s
               AND a.event_id IS NOT NULL
             ORDER BY a.event_id, r.opened_at DESC
        ), stories AS MATERIALIZED (
            SELECT *, event_main_category(event_id) AS main_category FROM mine
        )
        SELECT * FROM (
            SELECT DISTINCT ON (m.event_id, s.id)
                   m.event_id, m.main_category, m.opened_at,
                   m.title AS read_title, m.language AS read_language,
                   m.source_name AS read_source, m.country::text AS read_country,
                   a.id, a.title, a.language, s.name AS source_name,
                   s.country::text AS country, 1 - (ae.embedding <=> e.centroid) AS relevance,
                   1 - (mine_ae.embedding <=> e.centroid) AS read_relevance,
                   1 - (ae.embedding <=> mine_ae.embedding) AS similarity
              FROM stories m
              JOIN event e ON e.id = m.event_id
              JOIN article_embedding mine_ae ON mine_ae.article_id = m.article_id AND mine_ae.model = e.model
              JOIN article a ON a.event_id = m.event_id
              JOIN article_embedding ae ON ae.article_id = a.id AND ae.model = e.model
              JOIN source s ON s.id = a.source_id AND s.active
             WHERE NOT EXISTS (SELECT 1 FROM reading r JOIN article o ON o.id = r.article_id
                                WHERE r.reader_id = %(reader)s AND o.source_id = s.id
                                  AND r.opened_at >= now() - %(unopened_since)s)
             ORDER BY m.event_id, s.id, ae.embedding <=> mine_ae.embedding, a.id
        ) closest
         ORDER BY opened_at DESC, event_id, source_name
        """,
        {"reader": reader_id, "read_since": read_since, "unopened_since": unopened_since},
    ).fetchall()


def unread_stories(conn: psycopg.Connection, reader_id: UUID, since: timedelta) -> list[dict]:
    """Return the recent stories of at least two outlets that the reader did not open, most covered first."""
    # Without expected_count, which costs about 1 ms per story: it is read for the stories chosen only.
    return conn.execute(
        """
        SELECT e.id, event_main_category(e.id) AS main_category
          FROM event_summary e
         WHERE e.last_seen_at >= now() - %(since)s AND e.source_count >= 2
           AND NOT is_theme(e.id)
           AND NOT EXISTS (SELECT 1 FROM reading r JOIN article a ON a.id = r.article_id
                            WHERE r.reader_id = %(reader)s AND a.event_id = e.id)
         ORDER BY e.source_count DESC, e.updated_at DESC, e.id
        """,
        {"reader": reader_id, "since": since},
    ).fetchall()


def articles_from(
    conn: psycopg.Connection,
    reader_id: UUID,
    event_ids: list[UUID],
    countries: list[str],
    unopened_since: timedelta,
) -> dict[UUID, dict]:
    """Return, for each event covered from these countries, their best article, from a new outlet first."""
    rows = conn.execute(
        """
        WITH opened AS (
            SELECT DISTINCT a.source_id FROM reading r JOIN article a ON a.id = r.article_id
             WHERE r.reader_id = %(reader)s AND r.opened_at >= now() - %(unopened_since)s
        )
        SELECT DISTINCT ON (a.event_id) a.event_id, a.id, a.title, a.language, s.name AS source_name
          FROM article a
          JOIN source s ON s.id = a.source_id AND s.active
          JOIN event e ON e.id = a.event_id
          JOIN article_embedding ae ON ae.article_id = a.id AND ae.model = e.model
         WHERE a.event_id = ANY(%(ids)s::uuid[]) AND s.country = ANY(%(countries)s::text[])
         ORDER BY a.event_id, s.id IN (SELECT source_id FROM opened), ae.embedding <=> e.centroid, a.id
        """,
        {"reader": reader_id, "ids": event_ids, "countries": countries, "unopened_since": unopened_since},
    ).fetchall()
    return {row["event_id"]: row for row in rows}


def outlets_per_country(conn: psycopg.Connection) -> dict[str, int]:
    """Count the active outlets of each country."""
    rows = conn.execute(
        "SELECT country::text AS country, count(*) AS n FROM source WHERE active GROUP BY country"
    ).fetchall()
    return {row["country"]: row["n"] for row in rows}


def declined_categories(conn: psycopg.Connection, reader_id: UUID) -> list[str]:
    """Return the topics the reader does not want, the last one declined first."""
    rows = conn.execute(
        """
        SELECT category FROM declined_category WHERE reader_id = %(reader)s
         ORDER BY declined_at DESC, category
        """,
        {"reader": reader_id},
    ).fetchall()
    return [row["category"] for row in rows]


def decline_category(conn: psycopg.Connection, reader_id: UUID, category: str) -> bool:
    """Stop recommending a topic; return False if it does not exist."""
    known = conn.execute("SELECT 1 FROM category WHERE slug = %(slug)s", {"slug": category}).fetchone()
    if known:
        conn.execute(
            """
            INSERT INTO declined_category (reader_id, category) VALUES (%(reader)s, %(slug)s)
            ON CONFLICT DO NOTHING
            """,
            {"reader": reader_id, "slug": category},
        )
        conn.commit()
    return known is not None


def accept_category(conn: psycopg.Connection, reader_id: UUID, category: str) -> None:
    """Recommend a topic again, if it was declined."""
    conn.execute(
        "DELETE FROM declined_category WHERE reader_id = %(reader)s AND category = %(slug)s",
        {"reader": reader_id, "slug": category},
    )
    conn.commit()
