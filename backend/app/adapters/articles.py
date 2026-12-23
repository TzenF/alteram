"""Article repository: storing articles, their embeddings and their event."""

from datetime import timedelta
from uuid import UUID

import psycopg

from app.adapters.sources import Feed
from app.domain.article import ParsedArticle


def insert_articles(conn: psycopg.Connection, feed: Feed, articles: list[ParsedArticle]) -> int:
    """Insert the articles not seen before (by URL), note which feed listed them; return how many are new."""
    added = 0
    with conn.cursor() as cur:
        for article in articles:
            row = cur.execute(
                """
                WITH new AS (
                    INSERT INTO article (source_id, url, title, excerpt, published_at, language)
                    VALUES (%(source_id)s::uuid, %(url)s, %(title)s, %(excerpt)s, %(published_at)s,
                            %(language)s)
                    ON CONFLICT (url) DO NOTHING
                    RETURNING id
                )
                SELECT id, true AS is_new FROM new
                UNION ALL
                SELECT id, false FROM article WHERE url = %(url)s AND NOT EXISTS (SELECT 1 FROM new)
                """,
                {
                    "source_id": feed.source_id,
                    "url": article.url,
                    "title": article.title,
                    "excerpt": article.excerpt,
                    "published_at": article.published_at,
                    "language": feed.language,
                },
            ).fetchone()
            cur.execute(
                """
                INSERT INTO article_feed (article_id, feed_id) VALUES (%(article)s::uuid, %(feed)s::uuid)
                ON CONFLICT DO NOTHING
                """,
                {"article": row["id"], "feed": feed.id},
            )
            added += row["is_new"]
    return added


def articles_without_embedding(conn: psycopg.Connection, model: str, limit: int) -> list[dict]:
    """Return up to `limit` articles (id, title, excerpt) that have no embedding for the model yet."""
    return conn.execute(
        """
        SELECT a.id, a.title, a.excerpt
          FROM article a
         WHERE NOT EXISTS (SELECT 1 FROM article_embedding ae
                            WHERE ae.article_id = a.id AND ae.model = %(model)s)
         ORDER BY a.first_seen_at, a.id
         LIMIT %(limit)s
        """,
        {"model": model, "limit": limit},
    ).fetchall()


def save_embeddings(conn: psycopg.Connection, model: str, vectors: dict[UUID, list[float]]) -> None:
    """Store one embedding per article for the model (existing ones are kept)."""
    with conn.cursor() as cur:
        for article_id, vector in vectors.items():
            cur.execute(
                """
                INSERT INTO article_embedding (article_id, model, embedding)
                VALUES (%(id)s::uuid, %(model)s, %(vector)s::vector)
                ON CONFLICT DO NOTHING
                """,
                {"id": article_id, "model": model, "vector": str(list(vector))},
            )


def unclustered_articles(conn: psycopg.Connection, model: str, limit: int) -> list[UUID]:
    """Return up to `limit` ids of embedded articles without an event, oldest first."""
    rows = conn.execute(
        """
        SELECT a.id
          FROM article a JOIN article_embedding ae ON ae.article_id = a.id AND ae.model = %(model)s
         WHERE a.event_id IS NULL
         ORDER BY article_time(a.published_at, a.first_seen_at), a.id
         LIMIT %(limit)s
        """,
        {"model": model, "limit": limit},
    ).fetchall()
    return [row["id"] for row in rows]


def attach_to_event(
    conn: psycopg.Connection,
    article_id: UUID,
    model: str,
    threshold: float,
    cohesion: float,
    window: timedelta,
) -> UUID:
    """Attach the article to an event, existing or new, and mark its twins there; return the event id."""
    row = conn.execute(
        """
        SELECT attach_to_event(
                   %(id)s::uuid, %(model)s, %(threshold)s::real, %(cohesion)s::real, %(window)s::interval
               ) AS event_id
        """,
        {"id": article_id, "model": model, "threshold": threshold, "cohesion": cohesion, "window": window},
    ).fetchone()
    conn.execute("SELECT mark_twins(%(id)s::uuid, %(model)s)", {"id": article_id, "model": model})
    return row["event_id"]
