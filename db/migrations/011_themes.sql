-- A theme is not a story: "20 best books of 2026" or "AI and cybersecurity" gather articles on the same subject that tell
-- different things. In a story, most articles have a twin: another article of the event that tells the same fact.
-- In a theme, each speaks for itself. Measured on 103 events (spikes/README.md, 22/12/2026).
-- Twins are marked when an article joins, so that lists only have to count them.
-- Idempotent: apply with
--   docker compose exec -T db psql -U alteram -d alteram -f /docker-entrypoint-initdb.d/011_themes.sql

ALTER TABLE article ADD COLUMN IF NOT EXISTS has_twin boolean NOT NULL DEFAULT false;

-- Marks an article that just joined its event, and the articles it is a twin of (similarity of 0.75 or more).
CREATE OR REPLACE FUNCTION mark_twins(p_article uuid, p_model text) RETURNS void LANGUAGE sql AS $$
    WITH twins AS (
        SELECT b.id
          FROM article a
          JOIN article_embedding x ON x.article_id = a.id AND x.model = p_model
          JOIN article b ON b.event_id = a.event_id AND b.id <> a.id
          JOIN article_embedding y ON y.article_id = b.id AND y.model = p_model
         WHERE a.id = p_article AND 1 - (x.embedding <=> y.embedding) >= 0.75
    )
    UPDATE article SET has_twin = true
     WHERE NOT has_twin
       AND (id IN (SELECT id FROM twins) OR (id = p_article AND EXISTS (SELECT 1 FROM twins)))
$$;

-- True when at most 40 % of the articles have a twin. Under 5 outlets there are too few articles to tell.
CREATE OR REPLACE FUNCTION is_theme(p_event uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT count(DISTINCT source_id) >= 5 AND avg(has_twin::int) <= 0.40 FROM article WHERE event_id = p_event
$$;

-- The articles already grouped, all at once: event by event, an article is compared only with those of its event.
UPDATE article SET has_twin = true
 WHERE NOT has_twin
   AND id IN (
        SELECT a.id
          FROM article a
          JOIN event e ON e.id = a.event_id
          JOIN article_embedding x ON x.article_id = a.id AND x.model = e.model
          JOIN article b ON b.event_id = a.event_id AND b.id <> a.id
          JOIN article_embedding y ON y.article_id = b.id AND y.model = e.model
         WHERE 1 - (x.embedding <=> y.embedding) >= 0.75);
