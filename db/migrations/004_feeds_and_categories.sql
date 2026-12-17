-- Outlets, feeds and categories. A source is now an outlet (Le Monde); it has one or more feeds (front page,
-- culture, sport…), and each feed belongs to one or more categories. Coverage still counts outlets.
-- Idempotent, like every migration: tests re-apply them all on each run. Apply on the dev database with
--   docker compose exec -T db psql -U alteram -d alteram -f /docker-entrypoint-initdb.d/004_feeds_and_categories.sql

CREATE TABLE IF NOT EXISTS category (
    slug     text PRIMARY KEY,
    label    text NOT NULL,
    position int  NOT NULL
);

INSERT INTO category (slug, label, position) VALUES
    ('world', 'World', 1), ('politics', 'Politics', 2), ('economy', 'Economy', 3), ('society', 'Society', 4),
    ('tech', 'Tech', 5), ('science', 'Science', 6), ('health', 'Health', 7), ('environment', 'Environment', 8),
    ('music', 'Music', 9), ('film_tv', 'Film & TV', 10), ('books', 'Books', 11), ('video_games', 'Video games', 12),
    ('arts', 'Arts', 13), ('sport', 'Sport', 14), ('ideas', 'Ideas', 15), ('general', 'Front pages', 16)
ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, position = EXCLUDED.position;

CREATE TABLE IF NOT EXISTS feed (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id       uuid NOT NULL REFERENCES source (id) ON DELETE CASCADE,
    url             text NOT NULL UNIQUE,
    -- Language of this feed's articles: one outlet can publish in several (France 24).
    language        text NOT NULL,
    active          boolean NOT NULL DEFAULT true,
    -- Polite fetching state (conditional GET), moved from source.
    etag            text,
    last_modified   text,
    last_fetched_at timestamptz,
    last_error      text,
    created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS feed_source_idx ON feed (source_id);

CREATE TABLE IF NOT EXISTS feed_category (
    feed_id  uuid NOT NULL REFERENCES feed (id) ON DELETE CASCADE,
    category text NOT NULL REFERENCES category (slug),
    PRIMARY KEY (feed_id, category)
);

-- Which feeds listed an article (one article can appear in an outlet's front page and in a section).
CREATE TABLE IF NOT EXISTS article_feed (
    article_id uuid NOT NULL REFERENCES article (id) ON DELETE CASCADE,
    feed_id    uuid NOT NULL REFERENCES feed (id) ON DELETE CASCADE,
    PRIMARY KEY (article_id, feed_id)
);
CREATE INDEX IF NOT EXISTS article_feed_feed_idx ON article_feed (feed_id);

-- One-time move of the existing data: each source's feed becomes a row of `feed`, then the columns go.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_name = 'source' AND column_name = 'feed_url') THEN
        EXECUTE $move$
            INSERT INTO feed (source_id, url, language, active, etag, last_modified, last_fetched_at, last_error)
            SELECT id, feed_url, language, active, etag, last_modified, last_fetched_at, last_error FROM source
            ON CONFLICT (url) DO NOTHING;
            INSERT INTO article_feed (article_id, feed_id)
            SELECT a.id, f.id FROM article a JOIN feed f ON f.source_id = a.source_id
            ON CONFLICT DO NOTHING;
            ALTER TABLE source DROP COLUMN feed_url, DROP COLUMN etag, DROP COLUMN last_modified,
                               DROP COLUMN last_fetched_at, DROP COLUMN last_error;
        $move$;
    END IF;
END
$$;

-- An event's categories, by a weighted vote of the feeds that listed its articles: each feed has one vote,
-- split between its categories (front pages, "general", left out), and a category is kept if it gets at least
-- half the votes of the strongest one. So one mixed feed ("eco-tech") does not tag an economy story as tech.
CREATE OR REPLACE FUNCTION event_categories(p_event uuid)
RETURNS text[] LANGUAGE sql STABLE AS $$
    WITH feeds AS (
        SELECT DISTINCT af.feed_id
          FROM article a JOIN article_feed af ON af.article_id = a.id
         WHERE a.event_id = p_event
    ), shares AS (
        SELECT fc.category, 1.0 / count(*) OVER (PARTITION BY fc.feed_id) AS share
          FROM feeds f JOIN feed_category fc ON fc.feed_id = f.feed_id
         WHERE fc.category <> 'general'
    ), totals AS (
        SELECT category, sum(share) AS weight FROM shares GROUP BY category
    )
    SELECT coalesce(array_agg(category ORDER BY category), '{}')
      FROM totals
     WHERE weight >= (SELECT max(weight) FROM totals) / 2
$$;

-- The outlets expected to cover an event: those that did, plus every active outlet with an active feed in one
-- of the event's categories (front-page feeds when the event has no category). The only place where the
-- "who doesn't" rule is written.
CREATE OR REPLACE FUNCTION expected_sources(p_event uuid)
RETURNS TABLE (source_id uuid) LANGUAGE sql STABLE AS $$
    WITH cats AS (SELECT event_categories(p_event) AS list)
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

-- event_summary (002) plus categories and how many outlets were expected. A separate view, so that 002 can
-- still be re-applied as it is.
CREATE OR REPLACE VIEW event_overview AS
SELECT es.*,
       event_categories(es.id)                          AS categories,
       (SELECT count(*) FROM expected_sources(es.id))   AS expected_count
  FROM event_summary es;
