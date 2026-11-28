/**
 * v233 · Fictitious-money ranking (owner, 28-nov-2026): what each player has won or lost with the fictitious balance,
 * per game or across all games, over a period and on one platform. Read from arena_game_results (gameResults.ts),
 * which the server writes when it pays out a duel or a competition. Equal totals share a position (1, 1, 3).
 * Deleted accounts never appear. Real money has its own ranking (postgresRankingRepository.ts), still empty.
 */
import type { Pool } from "pg";
import type { Platform } from "@/lib/platform";
import type { RankingPeriod } from "@/lib/rankingPeriod";

export const FICTITIOUS_RANKING_LIMIT = 50;

export type FictitiousRankingEntry = { position: number; name: string; avatar: number; netMinor: number; played: number; you: boolean };
export type FictitiousRankingPage = {
  source: "server";
  scope: "fictitious";
  game: string;
  period: RankingPeriod;
  platform: Platform;
  entries: FictitiousRankingEntry[];
  you: FictitiousRankingEntry | null;
};

const SINCE: Record<RankingPeriod, string | null> = { "1w": "7 days", "1m": "1 month", "6m": "6 months", "1y": "1 year", all: null };

export async function readFictitiousRanking(
  pool: Pool,
  q: { game: string; period: RankingPeriod; platform: Platform; accountId: string | null },
): Promise<FictitiousRankingPage> {
  const { rows } = await pool.query(
    `WITH totals AS (
       SELECT r.account_id, sum(r.net_minor)::bigint AS net, count(DISTINCT r.source || ':' || r.source_id)::int AS played
         FROM arena_game_results r JOIN arena_accounts a USING (account_id)
        WHERE r.scope = 'fictitious' AND r.platform = $1 AND ($2::text IS NULL OR r.game_id = $2)
          AND ($3::interval IS NULL OR r.decided_at >= now() - $3::interval) AND a.deleted_at IS NULL
        GROUP BY r.account_id),
     ranked AS (
       SELECT t.*, a.display_name, a.avatar, rank() OVER (ORDER BY t.net DESC)::int AS position,
              row_number() OVER (ORDER BY t.net DESC, a.display_name, t.account_id)::int AS n
         FROM totals t JOIN arena_accounts a USING (account_id))
     SELECT * FROM ranked WHERE n <= $4 OR account_id = $5::uuid ORDER BY n`,
    [q.platform, q.game === "all" ? null : q.game, SINCE[q.period], FICTITIOUS_RANKING_LIMIT, q.accountId],
  );
  const entries: FictitiousRankingEntry[] = rows.map((r) => ({
    position: Number(r.position), name: String(r.display_name), avatar: Number(r.avatar), netMinor: Number(r.net),
    played: Number(r.played), you: q.accountId !== null && r.account_id === q.accountId,
  }));
  const you = entries.find((e) => e.you) ?? null;
  return {
    source: "server", scope: "fictitious", game: q.game, period: q.period, platform: q.platform,
    entries: entries.filter((e, i) => i < FICTITIOUS_RANKING_LIMIT),
    you,
  };
}
