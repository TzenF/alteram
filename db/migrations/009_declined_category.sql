-- Topics a reader does not want to be recommended ("Not for me", F23).
-- Idempotent: apply with
--   docker compose exec -T db psql -U alteram -d alteram -f /docker-entrypoint-initdb.d/009_declined_category.sql

CREATE TABLE IF NOT EXISTS declined_category (
    reader_id   uuid NOT NULL REFERENCES reader (id) ON DELETE CASCADE,
    category    text NOT NULL REFERENCES category (slug),
    declined_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (reader_id, category)
);
