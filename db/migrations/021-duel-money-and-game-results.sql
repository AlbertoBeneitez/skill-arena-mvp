-- v233 · Owner, 28-nov-2026: a ranking of fictitious money per game, counting group competitions AND 1 vs 1 duels.
-- Additive only.
--
-- 1. Duels with an entry now move fictitious money on the server, in the same double-entry ledger as competitions:
--    the entry goes from the player to a pot that belongs to the duel (match_id), and the pot is paid out when the
--    server resolves the duel. Until now a duel's entry only changed the balance shown in the player's browser.
--    The accounts CHECK is replaced to admit that pot (owner, 28-nov-2026: changes to the ledger need no approval).
-- 2. arena_game_results: one row per player, game and decided duel or competition, with what that player won or lost
--    in it (net, in cents). Written by the server in the same transaction that pays out; it is the read model of the
--    per-game ranking, so the ranking never has to re-read every posting.
ALTER TABLE arena_ledger_accounts ADD COLUMN IF NOT EXISTS match_id text;
ALTER TABLE arena_ledger_accounts DROP CONSTRAINT IF EXISTS arena_ledger_accounts_check;
ALTER TABLE arena_ledger_accounts ADD CONSTRAINT arena_ledger_accounts_check CHECK (
     (kind = 'player' AND owner_account_id IS NOT NULL AND competition_id IS NULL AND match_id IS NULL)
  OR (kind = 'pot' AND owner_account_id IS NULL
      AND ((competition_id IS NOT NULL AND match_id IS NULL) OR (competition_id IS NULL AND match_id IS NOT NULL)))
  OR (kind NOT IN ('player', 'pot') AND owner_account_id IS NULL AND competition_id IS NULL AND match_id IS NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS arena_ledger_match_pot_once ON arena_ledger_accounts(match_id, currency, scope)
  WHERE kind = 'pot' AND match_id IS NOT NULL;

ALTER TABLE arena_ledger_transactions ADD COLUMN IF NOT EXISTS match_id text;
CREATE INDEX IF NOT EXISTS arena_ledger_tx_match ON arena_ledger_transactions(match_id, kind) WHERE match_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS arena_game_results (
  result_id  bigserial PRIMARY KEY,
  scope      text NOT NULL DEFAULT 'fictitious' CHECK (scope IN ('fictitious', 'real')),
  account_id uuid NOT NULL REFERENCES arena_accounts(account_id) ON DELETE CASCADE,
  game_id    text NOT NULL CHECK (char_length(game_id) BETWEEN 1 AND 64),
  platform   text NOT NULL CHECK (platform IN ('mobile', 'desktop')),
  source     text NOT NULL CHECK (source IN ('duel', 'competition')),
  source_id  text NOT NULL CHECK (char_length(source_id) BETWEEN 1 AND 128),
  net_minor  bigint NOT NULL,
  decided_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source, source_id, account_id, game_id)
);
CREATE INDEX IF NOT EXISTS arena_game_results_ranking ON arena_game_results(scope, platform, game_id, decided_at);
CREATE INDEX IF NOT EXISTS arena_game_results_account ON arena_game_results(account_id);
