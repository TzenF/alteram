"""The demo's sample reader: made-up readings and saved items, in temporary tables that hide the real ones."""

from uuid import UUID

import psycopg

from app.domain.reader import Reader

# The sample reader has no account: this id exists only in the temporary tables.
SAMPLE_READER = Reader(id=UUID(int=0), name="Sample reader", is_owner=False)


def hide_real_reader(conn: psycopg.Connection) -> None:
    """Hide the real reader's tables behind empty temporary ones, then forbid any write to the database."""
    # PostgreSQL looks a table up among the temporary ones first, so every later query of this connection
    # reads these. A read-only transaction still writes to temporary tables; one snapshot keeps the files
    # coherent with each other.
    conn.execute("CREATE TEMPORARY TABLE reading (LIKE public.reading INCLUDING DEFAULTS)")
    conn.execute("CREATE TEMPORARY TABLE saved_item (LIKE public.saved_item INCLUDING DEFAULTS)")
    conn.execute(
        "CREATE TEMPORARY TABLE declined_category (LIKE public.declined_category INCLUDING DEFAULTS)"
    )
    conn.commit()
    conn.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")


def add_readings(conn: psycopg.Connection, outlets: dict[str, int], ignored: str) -> None:
    """Open this many articles of each outlet, none of the ignored category, at random but always the same."""
    conn.execute(
        """
        INSERT INTO reading (reader_id, article_id, opened_at)
        SELECT %(reader)s, a.id, least(a.first_seen_at + interval '2 hours', now())
          FROM unnest(%(names)s::text[], %(counts)s::int[]) AS w (name, n)
          JOIN source s ON s.name = w.name
         CROSS JOIN LATERAL (SELECT id, first_seen_at FROM article
                              WHERE source_id = s.id AND first_seen_at >= now() - interval '7 days'
                                AND NOT coalesce(%(ignored)s = ANY(event_categories(event_id)), false)
                              ORDER BY md5(id::text) LIMIT w.n) a
        """,
        {
            "reader": SAMPLE_READER.id,
            "names": list(outlets),
            "counts": list(outlets.values()),
            "ignored": ignored,
        },
    )


def add_saved(conn: psycopg.Connection, events: list[UUID], read: list[UUID], articles: list[UUID]) -> None:
    """Keep these events and articles for later, and mark the `read` events as read."""
    conn.execute(
        """
        INSERT INTO saved_item (reader_id, event_id, article_id, saved_at, read_at)
        SELECT %(reader)s::uuid, id, NULL::uuid, now() - n * interval '3 hours', NULL::timestamptz
          FROM unnest(%(events)s::uuid[]) WITH ORDINALITY AS e (id, n)
        UNION ALL
        SELECT %(reader)s::uuid, id, NULL, now() - interval '1 day', now() - n * interval '1 hour'
          FROM unnest(%(read)s::uuid[]) WITH ORDINALITY AS r (id, n)
        UNION ALL
        SELECT %(reader)s::uuid, NULL, id, now() - n * interval '2 hours', NULL
          FROM unnest(%(articles)s::uuid[]) WITH ORDINALITY AS a (id, n)
        """,
        {"reader": SAMPLE_READER.id, "events": events, "read": read, "articles": articles},
    )
