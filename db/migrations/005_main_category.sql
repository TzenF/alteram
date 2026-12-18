-- One main category per event: the interface draws a story in a single colour.
-- The weighted vote of migration 004 moves to event_category_weights, so that event_categories (redefined here
-- with the same result) and event_main_category share it.
-- Idempotent: apply with
--   docker compose exec -T db psql -U alteram -d alteram -f /docker-entrypoint-initdb.d/005_main_category.sql

-- Each feed that listed the event shares one vote between its categories; front pages do not vote.
CREATE OR REPLACE FUNCTION event_category_weights(p_event uuid)
RETURNS TABLE (category text, weight numeric) LANGUAGE sql STABLE AS $$
    WITH feeds AS (
        SELECT DISTINCT af.feed_id
          FROM article a JOIN article_feed af ON af.article_id = a.id
         WHERE a.event_id = p_event
    ), shares AS (
        SELECT fc.category, 1.0 / count(*) OVER (PARTITION BY fc.feed_id) AS share
          FROM feeds f JOIN feed_category fc ON fc.feed_id = f.feed_id
         WHERE fc.category <> 'general'
    )
    SELECT s.category, sum(s.share) FROM shares s GROUP BY s.category
$$;

-- The categories with at least half the votes of the first one, in alphabetical order.
CREATE OR REPLACE FUNCTION event_categories(p_event uuid)
RETURNS text[] LANGUAGE sql STABLE AS $$
    WITH totals AS (SELECT * FROM event_category_weights(p_event))
    SELECT coalesce(array_agg(category ORDER BY category), '{}')
      FROM totals
     WHERE weight >= (SELECT max(weight) FROM totals) / 2
$$;

-- The event's category with the most votes, the first in display order when tied; null when only front pages
-- listed it. "World" wins only when it is alone: foreign desks file every foreign story there, whatever its topic.
CREATE OR REPLACE FUNCTION event_main_category(p_event uuid)
RETURNS text LANGUAGE sql STABLE AS $$
    SELECT w.category
      FROM event_category_weights(p_event) w JOIN category c ON c.slug = w.category
     WHERE w.category = ANY (event_categories(p_event))
     ORDER BY w.category = 'world', w.weight DESC, c.position, c.slug
     LIMIT 1
$$;
