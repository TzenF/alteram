-- One row per event with its coverage indicators: the only place where they are computed.
-- Idempotent: apply with
--   docker compose exec -T db psql -U alteram -d alteram -f /docker-entrypoint-initdb.d/002_event_summary.sql

CREATE OR REPLACE VIEW event_summary AS
SELECT e.id,
       e.last_seen_at,
       stats.article_count,
       stats.source_count,
       stats.countries,
       stats.languages,
       stats.started_at,
       stats.updated_at,
       -- Title: the article closest to the event's centroid, i.e. the most representative one.
       (SELECT a.title
          FROM article a JOIN article_embedding ae ON ae.article_id = a.id AND ae.model = e.model
         WHERE a.event_id = e.id
         ORDER BY ae.embedding <=> e.centroid, a.id
         LIMIT 1) AS title,
       -- First publisher: the source of the earliest article.
       (SELECT s.name
          FROM article a JOIN source s ON s.id = a.source_id
         WHERE a.event_id = e.id
         ORDER BY article_time(a.published_at, a.first_seen_at), a.id
         LIMIT 1) AS first_source
  FROM event e
  JOIN LATERAL (
        SELECT count(*)                                                  AS article_count,
               count(DISTINCT a.source_id)                               AS source_count,
               array_agg(DISTINCT s.country::text ORDER BY s.country::text) AS countries,
               array_agg(DISTINCT s.language ORDER BY s.language)        AS languages,
               min(article_time(a.published_at, a.first_seen_at))        AS started_at,
               max(article_time(a.published_at, a.first_seen_at))        AS updated_at
          FROM article a JOIN source s ON s.id = a.source_id
         WHERE a.event_id = e.id
       ) stats ON stats.article_count > 0;
