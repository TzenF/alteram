"""Source repository: the outlets we follow, their feeds, the feeds' categories and fetch state."""

from dataclasses import dataclass
from datetime import timedelta
from uuid import UUID

import psycopg


@dataclass(frozen=True)
class Feed:
    """A followed feed, with its outlet and what is needed to fetch it politely."""

    id: UUID
    source_id: UUID
    name: str
    url: str
    language: str
    etag: str | None
    last_modified: str | None


def upsert_feeds(conn: psycopg.Connection, rows: list[dict[str, str]]) -> int:
    """Insert or update outlets (by name), their feeds (by URL) and the feeds' categories; return the rows."""
    with conn.cursor() as cur:
        for row in rows:
            source = cur.execute(
                """
                INSERT INTO source (name, country, language, media_type)
                VALUES (%(outlet)s, %(country)s, %(language)s, %(media_type)s)
                ON CONFLICT (name) DO UPDATE
                   SET country = EXCLUDED.country, media_type = EXCLUDED.media_type
                RETURNING id
                """,
                row,
            ).fetchone()
            feed = cur.execute(
                """
                INSERT INTO feed (source_id, url, language)
                VALUES (%(source_id)s::uuid, %(feed_url)s, %(language)s)
                ON CONFLICT (url) DO UPDATE SET source_id = EXCLUDED.source_id, language = EXCLUDED.language
                RETURNING id
                """,
                {**row, "source_id": source["id"]},
            ).fetchone()
            categories = [c.strip() for c in row["categories"].split(";") if c.strip()]
            cur.execute(
                """
                DELETE FROM feed_category WHERE feed_id = %(id)s::uuid AND NOT category = ANY(%(categories)s)
                """,
                {"id": feed["id"], "categories": categories},
            )
            for category in categories:
                cur.execute(
                    """
                    INSERT INTO feed_category (feed_id, category) VALUES (%(id)s::uuid, %(category)s)
                    ON CONFLICT DO NOTHING
                    """,
                    {"id": feed["id"], "category": category},
                )
    conn.commit()
    return len(rows)


def due_feeds(conn: psycopg.Connection, interval: timedelta) -> list[Feed]:
    """Return the active feeds of active outlets never fetched, or not fetched for at least the interval."""
    rows = conn.execute(
        """
        SELECT f.id, f.source_id, s.name, f.url, f.language, f.etag, f.last_modified
          FROM feed f JOIN source s ON s.id = f.source_id
         WHERE s.active AND f.active
           AND (f.last_fetched_at IS NULL OR f.last_fetched_at <= now() - %(interval)s)
         ORDER BY s.name, f.url
        """,
        {"interval": interval},
    ).fetchall()
    return [Feed(**row) for row in rows]


def record_fetch(
    conn: psycopg.Connection,
    feed_id: UUID,
    *,
    etag: str | None,
    last_modified: str | None,
    error: str | None,
) -> None:
    """Store the outcome of a fetch: cache validators on success, the error message otherwise."""
    conn.execute(
        """
        UPDATE feed
           SET last_fetched_at = now(),
               last_error = %(error)s,
               etag = CASE WHEN %(error)s::text IS NULL THEN %(etag)s ELSE etag END,
               last_modified = CASE WHEN %(error)s::text IS NULL THEN %(last_modified)s ELSE last_modified END
         WHERE id = %(id)s::uuid
        """,
        {"id": feed_id, "etag": etag, "last_modified": last_modified, "error": error},
    )


def feed_health(conn: psycopg.Connection) -> list[dict]:
    """Return every feed with its outlet, categories, fetch state and articles listed in the last 24 hours."""
    return conn.execute(
        """
        SELECT f.id, s.name, f.url, s.country::text AS country, f.language, s.media_type,
               s.active AND f.active AS active, f.last_fetched_at, f.last_error,
               coalesce((SELECT array_agg(fc.category ORDER BY c.position)
                           FROM feed_category fc JOIN category c ON c.slug = fc.category
                          WHERE fc.feed_id = f.id), '{}') AS categories,
               (SELECT count(*) FROM article_feed af JOIN article a ON a.id = af.article_id
                 WHERE af.feed_id = f.id AND a.first_seen_at >= now() - interval '24 hours') AS articles_24h
          FROM feed f JOIN source s ON s.id = f.source_id
         ORDER BY s.name, f.url
        """
    ).fetchall()


def categories(conn: psycopg.Connection) -> list[dict]:
    """Return every category in display order."""
    return conn.execute("SELECT slug, label FROM category ORDER BY position").fetchall()
