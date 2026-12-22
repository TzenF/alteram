-- Speed: an event's categories are worked out once, not once per feed compared with them.
-- Same answer as in migration 004. With 139 outlets and 224 feeds, the event list took 2.6 s (22/12/2026).
-- Idempotent.

CREATE OR REPLACE FUNCTION expected_sources(p_event uuid)
RETURNS TABLE (source_id uuid)
LANGUAGE sql STABLE AS $$
    WITH cats AS MATERIALIZED (SELECT event_categories(p_event) AS list)
    SELECT a.source_id FROM article a WHERE a.event_id = p_event
    UNION
    SELECT f.source_id
      FROM feed f
      JOIN source s ON s.id = f.source_id
      JOIN feed_category fc ON fc.feed_id = f.id
     CROSS JOIN cats
     WHERE s.active AND f.active
       AND (fc.category = ANY (cats.list) OR (cardinality(cats.list) = 0 AND fc.category = 'general'))
$$;
