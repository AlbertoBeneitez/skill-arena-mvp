import { json } from "@/lib/server/accountHttp";
import { isStudioOwner } from "@/lib/server/studioProposals";
import { internalMetrics, METRIC_DAYS } from "@/lib/server/internalMetrics";
import { getProductionPostgresPool } from "@/lib/server/postgresPool";

/** v238 · Internal panel data. Only the owner (STUDIO_OWNER_ACCOUNTS); anyone else gets 404, as if it did not exist. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!process.env.DATABASE_URL || !isStudioOwner(req)) return json({ error: "NOT_FOUND" }, 404);
  const url = new URL(req.url);
  const days = Number(url.searchParams.get("days") ?? 7), platform = url.searchParams.get("platform") ?? "all";
  if (!(METRIC_DAYS as readonly number[]).includes(days) || !["all", "mobile", "desktop"].includes(platform))
    return json({ error: "INVALID_QUERY" }, 400);
  try {
    return json(await internalMetrics(getProductionPostgresPool(), { days, platform: platform as "all" | "mobile" | "desktop" }));
  } catch {
    return json({ error: "STORAGE_FAILED" }, 503);
  }
}
