-- v233 · Owner, 28-nov-2026: a ranking of fictitious money per game, counting group competitions AND 1 vs 1 duels.
-- Additive only.
--
-- 1. Duels with an entry now move fictitious money on the server, in the same double-entry ledger as competitions:
--    the entry is held by the house while the duel is open (transactions marked with the duel's match_id, so the duel's
--    pot is what the house holds under that id) and paid out when the server resolves the duel. Until now a duel's
--    entry only changed the balance shown in the player's browser. A dedicated pot account per duel would need the
--    accounts CHECK constraint replaced, which the automatic migrator refuses (owner's decision; needed for real money).
-- 2. arena_game_results: one row per player, game and decided duel or competition, with what that player won or lost
--    in it (net, in cents). Written by the server in the same transaction that pays out; it is the read model of the
--    per-game ranking, so the ranking never has to re-read every posting.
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
