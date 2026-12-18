-- "Read later" (F22): an event or an article the reader keeps, until they have read it.
-- No reader yet: like reading, this table gets a reader column with the accounts (F24).
-- Idempotent: apply with
--   docker compose exec -T db psql -U alteram -d alteram -f /docker-entrypoint-initdb.d/007_saved_items.sql

CREATE TABLE IF NOT EXISTS saved_item (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id   uuid UNIQUE REFERENCES event (id) ON DELETE CASCADE,
    article_id uuid UNIQUE REFERENCES article (id) ON DELETE CASCADE,
    saved_at   timestamptz NOT NULL DEFAULT now(),
    read_at    timestamptz,
    CONSTRAINT saved_item_one_target CHECK (num_nonnulls(event_id, article_id) = 1)
);
