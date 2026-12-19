-- Accounts (F24): each reader has their own readings and saved items. Events and sources stay shared.
-- What exists before the first account has no reader; that account takes it over when it is created
-- (adapters/readers.py).
-- Idempotent: apply with
--   docker compose exec -T db psql -U alteram -d alteram -f /docker-entrypoint-initdb.d/008_readers.sql

CREATE TABLE IF NOT EXISTS reader (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name          text NOT NULL,
    password_hash text NOT NULL,
    is_owner      boolean NOT NULL DEFAULT false,   -- the first account: the only one that edits the sources
    created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS reader_name_key ON reader (lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS reader_one_owner ON reader (is_owner) WHERE is_owner;

-- Only a fingerprint of the session token is kept: reading this table does not let anyone sign in.
CREATE TABLE IF NOT EXISTS reader_session (
    token_hash bytea PRIMARY KEY,
    reader_id  uuid NOT NULL REFERENCES reader (id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
);

ALTER TABLE reading ADD COLUMN IF NOT EXISTS reader_id uuid REFERENCES reader (id) ON DELETE CASCADE;
ALTER TABLE saved_item ADD COLUMN IF NOT EXISTS reader_id uuid REFERENCES reader (id) ON DELETE CASCADE;

-- An item is saved once per reader, no longer once for everybody.
ALTER TABLE saved_item DROP CONSTRAINT IF EXISTS saved_item_event_id_key;
ALTER TABLE saved_item DROP CONSTRAINT IF EXISTS saved_item_article_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS saved_item_event_reader_key ON saved_item (event_id, reader_id);
CREATE UNIQUE INDEX IF NOT EXISTS saved_item_article_reader_key ON saved_item (article_id, reader_id);
