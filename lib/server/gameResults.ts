/**
 * v233 · Per-game results of fictitious money (migration 021, owner 28-nov-2026). One row per player, game and decided
 * duel or competition, with what the player won or lost there (net, cents). Written only by the server, in the same
 * transaction that pays out, so the fictitious ranking per game is always the sum of real ledger movements.
 */
import type { Queryable } from "./ledger";
import type { Platform } from "@/lib/platform";

export type GameResultRow = { accountId: string; gameId: string; netMinor: number };

export async function recordGameResults(
  c: Queryable,
  source: "duel" | "competition",
  sourceId: string,
  platform: Platform,
  rows: readonly GameResultRow[],
) {
  for (const r of rows) {
    if (!Number.isSafeInteger(r.netMinor)) continue;
    await c.query(
      `INSERT INTO arena_game_results(scope, account_id, game_id, platform, source, source_id, net_minor)
       VALUES ('fictitious', $1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
      [r.accountId, r.gameId, platform, source, sourceId, r.netMinor],
    );
  }
}

/**
 * Splits one player's net of a competition across the games of the matchdays they played: each game gets its share
 * of the matches (whole cents, the remainder to the most played game). With no match played, all to `fallbackGame`.
 */
export function splitByGames(netMinor: number, gamesPlayed: readonly string[], fallbackGame: string): { gameId: string; netMinor: number }[] {
  const counts = new Map<string, number>();
  for (const g of gamesPlayed) counts.set(g, (counts.get(g) ?? 0) + 1);
  if (!counts.size) return [{ gameId: fallbackGame, netMinor }];
  const total = gamesPlayed.length;
  const ordered = [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const parts = ordered.map(([gameId, n]) => ({ gameId, netMinor: Math.trunc((netMinor * n) / total) }));
  parts[0].netMinor += netMinor - parts.reduce((s, p) => s + p.netMinor, 0);
  return parts;
}
