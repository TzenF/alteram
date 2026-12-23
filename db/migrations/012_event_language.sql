-- The language of an event's title, that is of the article it comes from: a page in English that shows a French
-- headline must say so, or a screen reader reads it with an English voice.
-- A function rather than a column of event_summary, so that migration 002 can still be re-applied.
-- Idempotent: apply with
--   docker compose exec -T db psql -U alteram -d alteram -f /docker-entrypoint-initdb.d/012_event_language.sql

-- Same choice as the title in event_summary (migration 002): the article closest to the event's centroid.
CREATE OR REPLACE FUNCTION event_title_language(p_event uuid) RETURNS text LANGUAGE sql STABLE AS $$
    SELECT a.language
      FROM event e
      JOIN article a ON a.event_id = e.id
      JOIN article_embedding ae ON ae.article_id = a.id AND ae.model = e.model
     WHERE e.id = p_event
     ORDER BY ae.embedding <=> e.centroid, a.id
     LIMIT 1
$$;
