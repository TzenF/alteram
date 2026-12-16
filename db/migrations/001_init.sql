-- Initial schema: sources, articles, embeddings, events, readings.
-- Idempotent, so it can be re-applied on the dev database without losing data.

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS source (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name            text NOT NULL UNIQUE,
    feed_url        text NOT NULL UNIQUE,
    country         char(2) NOT NULL,
    language        text NOT NULL,
    media_type      text NOT NULL,
    leaning         text,
    active          boolean NOT NULL DEFAULT true,
    -- Polite fetching state (conditional GET).
    etag            text,
    last_modified   text,
    last_fetched_at timestamptz,
    last_error      text,
    created_at      timestamptz NOT NULL DEFAULT now()
);

-- An event groups articles covering the same story. Its centroid is the mean of its members' embeddings.
CREATE TABLE IF NOT EXISTS event (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    model         text NOT NULL,
    centroid      vector(1024) NOT NULL,
    first_seen_at timestamptz NOT NULL,
    last_seen_at  timestamptz NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS event_recent_idx ON event (model, last_seen_at);

CREATE TABLE IF NOT EXISTS article (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id     uuid NOT NULL REFERENCES source (id) ON DELETE CASCADE,
    url           text NOT NULL UNIQUE,
    title         text NOT NULL,
    -- Short excerpt only: full article text is never stored.
    excerpt       text NOT NULL DEFAULT '' CHECK (length(excerpt) <= 300),
    published_at  timestamptz,
    first_seen_at timestamptz NOT NULL DEFAULT now(),
    language      text NOT NULL,
    event_id      uuid REFERENCES event (id) ON DELETE SET NULL,
    duplicate_of  uuid REFERENCES article (id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS article_event_idx ON article (event_id);
CREATE INDEX IF NOT EXISTS article_unclustered_idx ON article (first_seen_at) WHERE event_id IS NULL;

-- One row per article and model: changing model means computing new rows, never overwriting.
CREATE TABLE IF NOT EXISTS article_embedding (
    article_id uuid NOT NULL REFERENCES article (id) ON DELETE CASCADE,
    model      text NOT NULL,
    embedding  vector(1024) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (article_id, model)
);

CREATE TABLE IF NOT EXISTS reading (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id uuid NOT NULL REFERENCES article (id) ON DELETE CASCADE,
    opened_at  timestamptz NOT NULL DEFAULT now()
);

-- Best known time of an article: its publication date, unless missing or later than when we first saw it
-- (feeds often carry wrong time zones).
CREATE OR REPLACE FUNCTION article_time(published_at timestamptz, first_seen_at timestamptz)
RETURNS timestamptz LANGUAGE sql IMMUTABLE AS $$
    SELECT LEAST(COALESCE(published_at, first_seen_at), first_seen_at)
$$;

-- Attaches an article to the closest recent event of the same model if similar enough, else starts a new event.
-- The only place where the grouping rule is written. Returns the event id.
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
     WHERE e.model = p_model AND e.last_seen_at >= v_time - p_window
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
