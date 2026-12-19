"""Bubble repository: what the reader read and what was available, counted along each dimension."""

from collections import defaultdict
from datetime import timedelta
from uuid import UUID

import psycopg

# Every dimension of a set of articles (`base`): country, language, media type, outlet, and category. An
# article's categories are its event's (weighted vote, migration 004), split equally; "none" if it has none.
_PROFILE = """
    WITH base AS ({base}),
    by_event AS (SELECT event_id, count(*) AS n FROM base GROUP BY event_id),
    categories AS (
        SELECT coalesce(c, 'none') AS key, sum(e.n::numeric / greatest(cardinality(l.list), 1)) AS weight
          FROM by_event e
         CROSS JOIN LATERAL (SELECT CASE WHEN e.event_id IS NULL THEN '{{}}'::text[]
                                         ELSE event_categories(e.event_id) END AS list) l
          LEFT JOIN LATERAL unnest(l.list) c ON true
         GROUP BY 1
    )
    SELECT 'country' AS dimension, country AS key, count(*)::numeric AS weight FROM base GROUP BY 2
    UNION ALL SELECT 'language', language, count(*) FROM base GROUP BY 2
    UNION ALL SELECT 'media_type', media_type, count(*) FROM base GROUP BY 2
    UNION ALL SELECT 'outlet', outlet, count(*) FROM base GROUP BY 2
    UNION ALL SELECT 'category', key, weight FROM categories
"""

_READ = """
    SELECT a.event_id, a.language, s.country::text AS country, s.media_type, s.name AS outlet
      FROM reading r JOIN article a ON a.id = r.article_id JOIN source s ON s.id = a.source_id
     WHERE r.reader_id = %(reader)s AND r.opened_at >= now() - %(since)s
"""

_AVAILABLE = """
    SELECT a.event_id, a.language, s.country::text AS country, s.media_type, s.name AS outlet
      FROM article a JOIN source s ON s.id = a.source_id
     WHERE s.active AND a.first_seen_at >= now() - %(since)s
"""

Profile = dict[str, dict[str, float]]


def _profile(conn: psycopg.Connection, base: str, values: dict) -> Profile:
    """Return, for each dimension, the weight of each value in the given set of articles."""
    profile: Profile = defaultdict(dict)
    for row in conn.execute(_PROFILE.format(base=base), values).fetchall():
        profile[row["dimension"]][row["key"]] = float(row["weight"])
    return profile


def reading_profile(conn: psycopg.Connection, reader_id: UUID, since: timedelta) -> Profile:
    """Return the readings of the period counted along each dimension."""
    return _profile(conn, _READ, {"reader": reader_id, "since": since})


def available_profile(conn: psycopg.Connection, since: timedelta) -> Profile:
    """Return the articles of active outlets first seen in the period, counted along each dimension."""
    return _profile(conn, _AVAILABLE, {"since": since})


def followed_outlets(conn: psycopg.Connection) -> list[str]:
    """Return the names of the active outlets with at least one active feed, in alphabetical order."""
    rows = conn.execute(
        """
        SELECT s.name FROM source s
         WHERE s.active AND EXISTS (SELECT 1 FROM feed f WHERE f.source_id = s.id AND f.active)
         ORDER BY lower(s.name)
        """
    ).fetchall()
    return [row["name"] for row in rows]
