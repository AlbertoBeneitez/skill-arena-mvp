import { json, readJson, sessionAccountId } from "@/lib/server/accountHttp";
import { sameOrigin } from "@/lib/server/publicMatchHttp";
import { refuseBot } from "@/lib/server/botProtection";
import { FeedbackError, readFeedback, submitFeedback } from "@/lib/server/feedback";
import { getProductionPostgresPool } from "@/lib/server/postgresPool";

/** v238 · «Enviar comentario». With or without an account; only the owner reads comments (internal panel). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const bot = await refuseBot();
  if (bot) return bot;
  try { sameOrigin(req); } catch { return json({ error: "ORIGIN_REJECTED" }, 403); }
  if (!process.env.DATABASE_URL) return json({ error: "FEEDBACK_UNAVAILABLE" }, 503);
  const input = readFeedback(await readJson(req, 4096));
  if (!input) return json({ error: "INVALID_FEEDBACK" }, 400);
  try {
    await submitFeedback(getProductionPostgresPool(), await sessionAccountId(req), input);
    return json({ ok: true });
  } catch (e) {
    if (e instanceof FeedbackError) return json({ error: e.code }, e.status);
    return json({ error: "STORAGE_FAILED" }, 503);
  }
}
