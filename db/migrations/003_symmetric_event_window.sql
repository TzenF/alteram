-- Fix: the 72 h window was only checked backwards (event still active after the article's time), so an old article
-- fetched late could join a much newer event. The event must now also have started at most one window after the
-- article. Idempotent: apply with
--   docker compose exec -T db psql -U alteram -d alteram -f /docker-entrypoint-initdb.d/003_symmetric_event_window.sql

CREATE OR REPLACE FUNCTION attach_to_event(
    p_article uuid, p_model text, p_threshold real, p_window interval
) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
    v_embedding vector(1024);
    v_time      timestamptz;
    v_event     uuid;
    v_distance  double precision;
BEGIN
    SELECT ae.embedding, article_time(a.published_at, a.first_seen_at)
      INTO v_embedding, v_time
      FROM article a JOIN article_embedding ae ON ae.article_id = a.id AND ae.model = p_model
     WHERE a.id = p_article;
    IF v_embedding IS NULL THEN
        RAISE EXCEPTION 'article % has no % embedding', p_article, p_model;
    END IF;

    SELECT e.id, e.centroid <=> v_embedding
      INTO v_event, v_distance
      FROM event e
     WHERE e.model = p_model
       AND e.last_seen_at >= v_time - p_window
       AND e.first_seen_at <= v_time + p_window
     ORDER BY e.centroid <=> v_embedding
     LIMIT 1;

    IF v_event IS NULL OR 1 - v_distance < p_threshold THEN
        INSERT INTO event (model, centroid, first_seen_at, last_seen_at)
        VALUES (p_model, v_embedding, v_time, v_time)
        RETURNING id INTO v_event;
        UPDATE article SET event_id = v_event WHERE id = p_article;
    ELSE
        UPDATE article SET event_id = v_event WHERE id = p_article;
        UPDATE event e
           SET centroid = (SELECT avg(ae.embedding)
                             FROM article a JOIN article_embedding ae ON ae.article_id = a.id AND ae.model = p_model
                            WHERE a.event_id = v_event),
               first_seen_at = LEAST(e.first_seen_at, v_time),
               last_seen_at  = GREATEST(e.last_seen_at, v_time)
         WHERE e.id = v_event;
    END IF;
    RETURN v_event;
END
$$;
