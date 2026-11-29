/** v238 · Internal panel and comments: consent decides who appears, counts stay counts, comments are bounded. */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { Pool } from "pg";
import { accountAuthKey, createAccount, deleteAccount } from "../lib/server/accounts";
import { recordEvent, setConsent } from "../lib/server/events";
import { applyMigrations } from "../lib/server/migrations";
import { internalMetrics } from "../lib/server/internalMetrics";
import { FeedbackError, readFeedback, submitFeedback } from "../lib/server/feedback";

const connectionString = process.env.TEST_DATABASE_URL;
assert.ok(connectionString);
const url = new URL(connectionString);
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
assert.equal(url.pathname, "/skill_arena_test");
const schema = `qa_panel_${randomBytes(8).toString("hex")}`,
  admin = new Pool({ connectionString, max: 1 }),
  pool = new Pool({ connectionString, max: 4, options: `-c search_path=${schema}` });
const SECRET = "p".repeat(40);
let created = false, n = 0;

async function attempt(accountId: string | null, gameId: string, state: string, opts: { platform?: string; ms?: number; error?: string } = {}) {
  n += 1;
  const matchId = `pm${n}-${randomBytes(4).toString("hex")}`, attemptId = `pa${n}-${randomBytes(4).toString("hex")}`;
  const manifest = { match_id: matchId, manifest_version: "3", game_id: gameId, game_version: "1.0.0" };
  await pool.query("INSERT INTO arena_matches(match_id, manifest, manifest_hash, player_a) VALUES ($1,$2::jsonb,$3,$4)", [matchId, JSON.stringify(manifest), `sha256:${"0".repeat(64)}`, `device-${n}`]);
  await pool.query("INSERT INTO arena_public_matches(match_id, policy_version, scope, expires_at, platform) VALUES ($1,'forfeit-on-disconnect-v2','training', now() + interval '1 day', $2)", [matchId, opts.platform ?? "mobile"]);
  const response = state === "verified" ? { ok: true, verified: true, score: 10, time_ms: opts.ms ?? 60_000, authoritative_source: "SERVER_REPLAY" }
    : state === "rejected" ? { ok: false, verified: false, error: opts.error ?? "INVALID_REPLAY" } : null;
  await pool.query(
    `INSERT INTO arena_public_attempts(attempt_id, match_id, player_id, slot, start_key, request_hash, ticket, state, lease_until, deadline, response, account_id)
     VALUES ($1,$2,$3,'A',$1,'h','{}'::jsonb,$4, now() + interval '1 day', now() + interval '1 day', $5::jsonb, $6)`,
    [attemptId, matchId, `device-${n}`, state, response ? JSON.stringify(response) : null, accountId]);
}

try {
  // Comment shape (pure)
  const ok = { body: "  Me gusta el billar  ", screen: "result", gameId: "billiards", platform: "mobile", appVersion: "2.38" };
  assert.deepEqual(readFeedback(ok), { ...ok, body: "Me gusta el billar" });
  assert.equal(readFeedback({ ...ok, extra: 1 }), null, "no extra fields");
  assert.equal(readFeedback({ ...ok, body: "ok" }), null, "too short");
  assert.equal(readFeedback({ ...ok, body: "x".repeat(1001) }), null, "too long");
  assert.equal(readFeedback({ ...ok, gameId: "no-such-game" }), null, "known games only");
  assert.equal(readFeedback({ ...ok, screen: "Result!" }), null);
  assert.equal(readFeedback({ ...ok, gameId: null })?.gameId, null);

  await admin.query(`CREATE SCHEMA ${schema}`);
  created = true;
  await applyMigrations(pool);
  const yes = await createAccount(pool, accountAuthKey("google", "panel-yes", SECRET), "Con Permiso", 1, "mobile");
  const no = await createAccount(pool, accountAuthKey("google", "panel-no", SECRET), "Sin Permiso", 2, "mobile");
  const gone = await createAccount(pool, accountAuthKey("google", "panel-gone", SECRET), "Retirado", 3, "mobile");
  await setConsent(pool, yes.id, true);
  await setConsent(pool, gone.id, true);
  await setConsent(pool, gone.id, false); // withdrawn: out of the panel at once

  await attempt(yes.id, "darts", "verified", { ms: 60_000 });
  await attempt(yes.id, "darts", "forfeited");
  await attempt(yes.id, "billiards", "rejected", { error: "INVALID_REPLAY" });
  await attempt(no.id, "darts", "verified");
  await attempt(no.id, "darts", "verified");
  await attempt(gone.id, "bowling", "verified");
  await attempt(null, "darts", "verified");
  await attempt(yes.id, "darts", "verified", { platform: "desktop" });
  assert.equal(await recordEvent(pool, yes.id, { kind: "game_opened", gameId: "pinball" }, "client"), true);
  assert.equal(await recordEvent(pool, yes.id, { kind: "client_error", data: { where: "game:darts", name: "TypeError" } }, "client"), true);
  assert.equal(await recordEvent(pool, yes.id, { kind: "client_error", data: { where: "game:darts", name: "a message with spaces" } }, "client"), false, "no free text in errors");
  assert.equal(await recordEvent(pool, no.id, { kind: "client_error", data: { where: "home", name: "TypeError" } }, "client"), false, "no consent, no event");

  const m = await internalMetrics(pool, { days: 7, platform: "mobile" });
  // Counts of every match (mobile only here)…
  assert.equal(m.summary.matches, 7);
  const darts = m.allGames.find((g) => g.game_id === "darts")!;
  assert.deepEqual([darts.matches, darts.finished, darts.abandoned, darts.rejected], [5, 4, 1, 0]);
  // …but people, durations and abandons only of who said yes.
  assert.equal(m.summary.consented_accounts, 1);
  assert.equal(m.summary.consented_players, 1);
  assert.deepEqual(m.people.map((p) => p.display_name), ["Con Permiso"]);
  assert.ok(!JSON.stringify(m).includes(no.id) && !JSON.stringify(m).includes(yes.id), "no account ids in the panel");
  assert.ok(!JSON.stringify(m).includes("Sin Permiso") && !JSON.stringify(m).includes("Retirado"));
  const dartsYes = m.games.find((g) => g.game_id === "darts")!;
  assert.deepEqual([dartsYes.players, dartsYes.matches, dartsYes.abandoned, dartsYes.median_ms], [1, 2, 1, 60_000]);
  assert.ok(!m.games.some((g) => g.game_id === "bowling"), "withdrawn consent is not shown");
  assert.deepEqual(m.openedWithoutMatches.map((o) => o.game_id), ["pinball"]);
  assert.deepEqual(m.clientErrors.map((e) => [e.where, e.name, e.events]), [["game:darts", "TypeError", 1]]);
  assert.deepEqual(m.verifierErrors.map((e) => [e.game_id, e.error, e.matches]), [["billiards", "INVALID_REPLAY", 1]]);
  // Platforms are not mixed when one is chosen.
  assert.equal((await internalMetrics(pool, { days: 7, platform: "desktop" })).summary.matches, 1);
  assert.equal((await internalMetrics(pool, { days: 7, platform: "all" })).summary.matches, 8);

  // Comments: stored, limited per account per day, gone with the account.
  const input = readFeedback(ok)!;
  for (let i = 0; i < 10; i++) await submitFeedback(pool, no.id, input);
  await assert.rejects(submitFeedback(pool, no.id, input), (e) => e instanceof FeedbackError && e.code === "FEEDBACK_LIMIT");
  await submitFeedback(pool, null, { ...input, gameId: null, screen: "settings" });
  const withComments = await internalMetrics(pool, { days: 7, platform: "all" });
  assert.equal(withComments.feedback.length, 11);
  assert.equal(withComments.feedback.filter((f) => f.display_name === null).length, 1, "a guest's comment has no name");
  await deleteAccount(pool, accountAuthKey("google", "panel-no", SECRET));
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM arena_feedback")).rows[0].n, 1, "comments go with the account");
  console.log("Internal panel: counts for every match, people/durations/abandons/errors only with consent (withdrawal hides at once), no account ids, platforms apart; comments validated, limited, deleted with the account");
} finally {
  if (created) await admin.query(`DROP SCHEMA ${schema} CASCADE`);
  await pool.end();
  await admin.end();
}
