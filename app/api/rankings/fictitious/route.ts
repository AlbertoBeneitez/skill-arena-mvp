import { GAMES } from "@/lib/games";
import { isPlatform } from "@/lib/platform";
import { RANKING_PERIODS, type RankingPeriod } from "@/lib/rankingPeriod";
import { sessionAccountId } from "@/lib/server/accountHttp";
import { readFictitiousRanking } from "@/lib/server/fictitiousRanking";
import { getProductionPostgresPool } from "@/lib/server/postgresPool";

/**
 * v233 · GET ?game=<game id | all>&period=<1w|1m|6m|1y|all>&platform=<mobile|desktop> — the fictitious-money ranking
 * (lib/server/fictitiousRanking.ts). Public read; the signed-in player's own row is marked and always included.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const headers = { "Cache-Control": "no-store" };
  const url = new URL(req.url);
  const game = url.searchParams.get("game") ?? "all";
  const period = url.searchParams.get("period") ?? "all";
  const platform = url.searchParams.get("platform") ?? "mobile";
  if ((game !== "all" && !GAMES.some((g) => g.id === game)) || !RANKING_PERIODS.includes(period as RankingPeriod) || !isPlatform(platform))
    return Response.json({ source: "server", error: "INVALID_RANKING_QUERY" }, { status: 400, headers });
  if (!process.env.DATABASE_URL) return Response.json({ source: "server", status: "not-configured" }, { headers });
  try {
    const accountId = await sessionAccountId(req);
    const page = await readFictitiousRanking(getProductionPostgresPool(), { game, period: period as RankingPeriod, platform, accountId });
    return Response.json(page, { headers });
  } catch {
    return Response.json({ source: "server", status: "unavailable", error: "RANKING_UNAVAILABLE" }, { status: 503, headers });
  }
}
