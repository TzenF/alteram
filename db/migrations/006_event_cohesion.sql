-- Grouping: being close to an event's centroid is no longer enough, the article must also resemble the event's
-- articles on average. The centroid of a loose event is vague and attracts anything on its theme ("AI"), which makes
-- it looser still. Embeddings have length 1 and the centroid is their plain average, so the inner product of the
-- centroid and the article IS its average similarity with the members: nothing more to store or to read.
-- The new parameter makes a new signature, so the old function is dropped. Idempotent: apply with
--   docker compose exec -T db psql -U alteram -d alteram -f /docker-entrypoint-initdb.d/006_event_cohesion.sql

CREATE OR REPLACE FUNCTION attach_to_event(
    p_article uuid, p_model text, p_threshold real, p_cohesion real, p_window interval
) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
    v_embedding vector(1024);
    v_time      timestamptz;
    v_event     uuid;
BEGIN
    SELECT ae.embedding, article_time(a.published_at, a.first_seen_at)
      INTO v_embedding, v_time
      FROM article a JOIN article_embedding ae ON ae.article_id = a.id AND ae.model = p_model
     WHERE a.id = p_article;
    IF v_embedding IS NULL THEN
        RAISE EXCEPTION 'article % has no % embedding', p_article, p_model;
    END IF;

    -- The closest event that meets both conditions (<#> is the NEGATIVE inner product).
    SELECT e.id
      INTO v_event
      FROM event e
     WHERE e.model = p_model
       AND e.last_seen_at >= v_time - p_window
       AND e.first_seen_at <= v_time + p_window
       AND 1 - (e.centroid <=> v_embedding) >= p_threshold
       AND -(e.centroid <#> v_embedding) >= p_cohesion
     ORDER BY e.centroid <=> v_embedding
     LIMIT 1;

    IF v_event IS NULL THEN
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

DROP FUNCTION IF EXISTS attach_to_event(uuid, text, real, interval);
