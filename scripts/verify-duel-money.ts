/**
 * v233 · Duel money on the server and the fictitious ranking per game (migration 021, lib/server/duelMoney.ts,
 * lib/server/fictitiousRanking.ts). Runs on a throwaway schema of the local test database.
 */
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { Pool, type PoolClient } from "pg";
import { applyMigrations } from "../lib/server/migrations";
import { accountAuthKey, createAccount, deleteAccount, refundExpiredDuelsOf } from "../lib/server/accounts";
import { ledgerBalance } from "../lib/server/ledger";
import { PublicMatchService } from "../lib/server/publicMatchService";
import { PostgresPublicAttemptRepository } from "../lib/server/postgresPublicAttemptRepository";
import { PublicAttemptError } from "../lib/server/publicAttemptRepository";
import { readFictitiousRanking } from "../lib/server/fictitiousRanking";
import { splitByGames } from "../lib/server/gameResults";
import { duelPot } from "../lib/server/duelMoney";

const connectionString = process.env.TEST_DATABASE_URL;
assert.ok(connectionString, "TEST_DATABASE_URL required; no skip");
const url = new URL(connectionString);
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
assert.equal(url.pathname, "/skill_arena_test");
const schema = `qa_duelmoney_${randomBytes(8).toString("hex")}`,
  admin = new Pool({ connectionString, max: 1 }),
  pool = new Pool({ connectionString, max: 8, options: `-c search_path=${schema}` });
const SECRET = "z".repeat(40);
const GAME = "precision-stack";
let created = false;

const repo = new PostgresPublicAttemptRepository(pool), service = new PublicMatchService(repo);
const balance = (id: string) => ledgerBalance(pool, { kind: "player", accountId: id }, "CC");
const pot = (matchId: string) => duelPot(pool, matchId);
const start = (actor: string, accountId: string | null, stake = 100, platform = "mobile") =>
  service.start(actor, { game_id: GAME, stake_minor: stake, start_key: randomUUID(), platform }, accountId);
const ids = async (actor: string) =>
  (await pool.query("SELECT attempt_id, match_id FROM arena_public_attempts WHERE player_id = $1 ORDER BY started_at DESC LIMIT 1", [actor])).rows[0] as { attempt_id: string; match_id: string };
/** The verification result as the server replay leaves it. */
const verify = (attemptId: string, score: number, timeMs = 1000) =>
  pool.query("UPDATE arena_public_attempts SET state = 'verified', response = $2::jsonb WHERE attempt_id = $1",
    [attemptId, JSON.stringify({ ok: true, verified: true, durable: true, score, time_ms: timeMs, attempt_id: attemptId })]);
/** Runs the repository's resolution (normally reached through complete/expire) in its own transaction. */
async function resolve(matchId: string) {
  const c: PoolClient = await pool.connect();
  try {
    await c.query("BEGIN");
    await (repo as unknown as { resolve(c: PoolClient, m: string): Promise<void> }).resolve(c, matchId);
    await c.query("COMMIT");
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
async function duel(a: { actor: string; id: string | null; score: number }, b: { actor: string; id: string | null; score: number }, stake = 100) {
  await start(a.actor, a.id, stake);
  const A = await ids(a.actor);
  await verify(A.attempt_id, a.score);
  await start(b.actor, b.id, stake);
  const B = await ids(b.actor);
  assert.equal(B.match_id, A.match_id, "paired");
  await verify(B.attempt_id, b.score);
  await resolve(A.match_id);
  return A.match_id;
}

try {
  await admin.query(`CREATE SCHEMA ${schema}`);
  created = true;
  await applyMigrations(pool);
  const acc: Record<string, string> = {}, keys: Record<string, string> = {};
  for (const name of ["Ana", "Bea", "Cid", "Dan"]) {
    keys[name] = accountAuthKey("google", `sub-${name}`, SECRET);
    acc[name] = (await createAccount(pool, keys[name], `Bot ${name}`, 2, "mobile")).id;
  }
  const W = 2500;

  // 1 · Win: each pays 1 ₵ into the duel's pot at the start; the winner gets 2 ₵ in the same transaction that decides.
  const m1 = await duel({ actor: "dev-ana", id: acc.Ana, score: 30 }, { actor: "dev-bea", id: acc.Bea, score: 20 });
  assert.equal(await balance(acc.Ana), W + 100);
  assert.equal(await balance(acc.Bea), W - 100);
  assert.equal(await pot(m1), 0, "the pot is empty after paying out");
  await resolve(m1);
  assert.equal(await balance(acc.Ana), W + 100, "a duel pays out once");

  // 2 · Exact tie: both entries come back; the per-game result is 0 for both.
  await duel({ actor: "dev-cid", id: acc.Cid, score: 10 }, { actor: "dev-dan", id: acc.Dan, score: 10 });
  assert.equal(await balance(acc.Cid), W);
  assert.equal(await balance(acc.Dan), W);

  // 3 · Against a player without an account: the house adds the missing half when the account wins…
  await duel({ actor: "guest-1", id: null, score: 5 }, { actor: "dev-cid", id: acc.Cid, score: 50 });
  assert.equal(await balance(acc.Cid), W + 100);
  // …and keeps the pot when the guest wins.
  await duel({ actor: "dev-dan", id: acc.Dan, score: 1 }, { actor: "guest-2", id: null, score: 9 });
  assert.equal(await balance(acc.Dan), W - 100);

  // 4 · Short balance: the start is refused and nothing is stored or charged.
  const before = (await pool.query("SELECT count(*)::int AS n FROM arena_public_attempts")).rows[0].n;
  await assert.rejects(start("dev-bea", acc.Bea, 5000), (e) => e instanceof PublicAttemptError && e.code === "INSUFFICIENT_BALANCE");
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM arena_public_attempts")).rows[0].n, before);
  assert.equal(await balance(acc.Bea), W - 100);

  // 5 · No rival within 24 h: the entry comes back when the app loads the account; never twice.
  await start("dev-ana", acc.Ana, 500);
  const lone = await ids("dev-ana");
  await verify(lone.attempt_id, 40);
  assert.equal(await balance(acc.Ana), W + 100 - 500);
  await refundExpiredDuelsOf(pool, keys.Ana);
  assert.equal(await balance(acc.Ana), W + 100 - 500, "not before it expires");
  // A stored match is immutable; the test moves its clock past the 24 h with the guard switched off for one statement.
  await pool.query("ALTER TABLE arena_public_matches DISABLE TRIGGER USER");
  await pool.query("UPDATE arena_public_matches SET expires_at = now() - interval '1 second' WHERE match_id = $1", [lone.match_id]);
  await pool.query("ALTER TABLE arena_public_matches ENABLE TRIGGER USER");
  await refundExpiredDuelsOf(pool, keys.Ana);
  await refundExpiredDuelsOf(pool, keys.Ana);
  assert.equal(await balance(acc.Ana), W + 100);
  await start("late", acc.Bea, 500);
  assert.equal((await pool.query("SELECT slot FROM arena_public_attempts WHERE player_id = 'late'")).rows[0].slot, "A", "an expired duel is never joined");

  // 6 · A free duel (no entry) moves no money and writes no result.
  const results = async () => (await pool.query("SELECT count(*)::int AS n FROM arena_game_results")).rows[0].n;
  const n0 = await results();
  await duel({ actor: "free-a", id: acc.Cid, score: 3 }, { actor: "free-b", id: acc.Dan, score: 2 }, 0);
  assert.equal(await results(), n0);

  // 7 · The ranking: per game and in total, equal totals share a position, the player's own row is marked.
  const page = await readFictitiousRanking(pool, { game: GAME, period: "all", platform: "mobile", accountId: acc.Bea });
  assert.deepEqual(page.entries.map((e) => [e.name, e.netMinor, e.position]), [["Bot Ana", 100, 1], ["Bot Cid", 100, 1], ["Bot Bea", -100, 3], ["Bot Dan", -100, 3]]);
  assert.equal(page.you?.name, "Bot Bea");
  assert.equal(page.entries.find((e) => e.name === "Bot Cid")?.played, 2, "duels counted (the tie too)");
  assert.equal((await readFictitiousRanking(pool, { game: "billiards", period: "all", platform: "mobile", accountId: null })).entries.length, 0, "another game is empty");
  assert.equal((await readFictitiousRanking(pool, { game: "all", period: "all", platform: "desktop", accountId: null })).entries.length, 0, "computers rank apart");
  await pool.query("UPDATE arena_game_results SET decided_at = now() - interval '2 months' WHERE account_id = $1", [acc.Ana]);
  assert.ok(!(await readFictitiousRanking(pool, { game: "all", period: "1m", platform: "mobile", accountId: null })).entries.some((e) => e.name === "Bot Ana"), "periods filter");

  // 8 · Erasure: the account leaves the ranking; the ledger keeps the movements.
  await deleteAccount(pool, keys.Dan);
  assert.ok(!(await readFictitiousRanking(pool, { game: "all", period: "all", platform: "mobile", accountId: null })).entries.some((e) => e.name.includes("Dan")));

  // 9 · The same account on two devices never meets itself.
  await start("cid-phone", acc.Cid);
  await verify((await ids("cid-phone")).attempt_id, 5);
  await start("cid-laptop", acc.Cid);
  assert.equal((await pool.query("SELECT slot FROM arena_public_attempts WHERE player_id = 'cid-laptop'")).rows[0].slot, "A");

  // 10 · Splitting a competition's net across its games: by matches played, whole cents, nothing lost.
  assert.deepEqual(splitByGames(-500, ["billiards", "darts", "billiards"], "x"), [{ gameId: "billiards", netMinor: -334 }, { gameId: "darts", netMinor: -166 }]);
  assert.deepEqual(splitByGames(7, [], "darts"), [{ gameId: "darts", netMinor: 7 }]);

  console.log("Duel money: entry into the duel's pot, one payout (win, tie, guest), short balance refused, refund without rival, free duels untouched; fictitious ranking per game, period and platform; erasure");
} finally {
  await pool.end();
  if (created) await admin.query(`DROP SCHEMA ${schema} CASCADE`);
  await admin.end();
}
