-- v238 · «Enviar comentario» (owner, 29-nov-2026: measure and listen during the beta). Additive only.
-- One row per comment a player chooses to send: their own text and where they were (screen, game, app version,
-- platform). With an account, the account; without one, nobody. No IP, no device data. Read only by the owner in the
-- internal panel. Deleted with the account (deleteAccount) and after 12 months (retention job).
CREATE TABLE IF NOT EXISTS arena_feedback (
  feedback_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at  timestamptz NOT NULL DEFAULT now(),
  account_id  uuid REFERENCES arena_accounts(account_id) ON DELETE CASCADE,
  platform    text NOT NULL CHECK (platform IN ('mobile', 'desktop')),
  app_version text NOT NULL CHECK (app_version ~ '^[0-9]{1,3}\.[0-9]{1,3}$'),
  screen      text NOT NULL CHECK (screen ~ '^[a-z][a-z-]{1,23}$'),
  game_id     text CHECK (game_id IS NULL OR game_id ~ '^[a-z][a-z0-9-]{1,39}$'),
  body        text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 3 AND 1000)
);
CREATE INDEX IF NOT EXISTS arena_feedback_time ON arena_feedback(created_at DESC);
CREATE INDEX IF NOT EXISTS arena_feedback_account ON arena_feedback(account_id, created_at) WHERE account_id IS NOT NULL;
