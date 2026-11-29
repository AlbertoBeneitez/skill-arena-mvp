/**
 * v238 · «Enviar comentario». A player sends a short text with where they were; only the owner reads it (internal
 * panel). Limits keep an open form from filling the database: per account per day, guests together per day, and the
 * whole table per day. Nothing about the sender is stored to enforce them (no IP). Comments older than
 * FEEDBACK_RETENTION_MONTHS are deleted when a new one arrives; an account's comments go with the account.
 */
import type { Pool } from "pg";
import { getGameDefinition } from "@/lib/games";
import { isPlatform, type Platform } from "@/lib/platform";

export const FEEDBACK_MAX_CHARS = 1000;
export const FEEDBACK_RETENTION_MONTHS = 12;
const PER_ACCOUNT_PER_DAY = 10, GUESTS_PER_DAY = 60, ALL_PER_DAY = 300;

export type FeedbackInput = { body: string; screen: string; gameId: string | null; platform: Platform; appVersion: string };
export class FeedbackError extends Error {
  constructor(public readonly code: "INVALID_FEEDBACK" | "FEEDBACK_LIMIT", public readonly status: number) { super(code); }
}

/** Validates what the browser sent; null when it does not follow the shape (no free fields beyond the text). */
export function readFeedback(raw: unknown): FeedbackInput | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const b = raw as Record<string, unknown>;
  const keys = Object.keys(b).sort().join(",");
  if (keys !== "appVersion,body,gameId,platform,screen") return null;
  if (typeof b.body !== "string") return null;
  // Control characters out (line breaks stay); the text is shown as text, never as HTML.
  const body = b.body.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").trim();
  if (body.length < 3 || body.length > FEEDBACK_MAX_CHARS) return null;
  if (typeof b.screen !== "string" || !/^[a-z][a-z-]{1,23}$/.test(b.screen)) return null;
  if (b.gameId !== null && (typeof b.gameId !== "string" || !getGameDefinition(b.gameId))) return null;
  if (!isPlatform(b.platform)) return null;
  if (typeof b.appVersion !== "string" || !/^\d{1,3}\.\d{1,3}$/.test(b.appVersion)) return null;
  return { body, screen: b.screen, gameId: b.gameId as string | null, platform: b.platform, appVersion: b.appVersion };
}

export async function submitFeedback(pool: Pool, accountId: string | null, input: FeedbackInput): Promise<void> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    // One writer at a time, so parallel requests cannot slip past a limit together.
    await c.query("SELECT pg_advisory_xact_lock(hashtext('arena_feedback'))");
    const { rows } = await c.query(
      `SELECT count(*)::int AS all_day,
              count(*) FILTER (WHERE account_id IS NULL)::int AS guests_day,
              count(*) FILTER (WHERE account_id = $1)::int AS mine_day
         FROM arena_feedback WHERE created_at > now() - interval '1 day'`,
      [accountId]);
    const r = rows[0];
    if (r.all_day >= ALL_PER_DAY || (accountId ? r.mine_day >= PER_ACCOUNT_PER_DAY : r.guests_day >= GUESTS_PER_DAY))
      throw new FeedbackError("FEEDBACK_LIMIT", 429);
    await c.query(
      `INSERT INTO arena_feedback (account_id, platform, app_version, screen, game_id, body) VALUES ($1, $2, $3, $4, $5, $6)`,
      [accountId, input.platform, input.appVersion, input.screen, input.gameId, input.body]);
    await c.query(`DELETE FROM arena_feedback WHERE created_at < now() - make_interval(months => $1)`, [FEEDBACK_RETENTION_MONTHS]);
    await c.query("COMMIT");
  } catch (e) {
    await c.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    c.release();
  }
}
