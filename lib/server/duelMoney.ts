/**
 * v233 · Fictitious money of 1 vs 1 duels on the server (owner, 28-nov-2026). Until v232 a duel's entry only changed
 * the balance shown in the browser; now, for a signed-in player, it is a ledger movement:
 *
 *   start      the entry goes from the player to the house, which holds it for this duel (refused when the balance is
 *              short). The duel's pot is what the house holds under the duel's match_id (duelPot);
 *   resolution the server pays out in the same transaction that decides the duel —
 *              winner: twice the entry (the published rule, `prizeForStake`); exact tie: each payer gets the entry back;
 *              nobody wins (both out): the house keeps it;
 *   no rival   a duel that expires (24 h) without a second player gives the entry back.
 *
 * A player without an account still plays with the browser's balance only; when such a player loses to an account, the
 * house adds the missing half of the prize (fictitious money only: real money never pairs anonymous players).
 * Every payout also writes the per-game results that feed the fictitious ranking (gameResults.ts).
 */
import { randomUUID } from "node:crypto";
import { ledgerBalance, postTransaction, type PostingInput, type Queryable } from "./ledger";
import { recordGameResults, type GameResultRow } from "./gameResults";
import { PublicAttemptError } from "./publicAttemptRepository";
import type { Platform } from "@/lib/platform";

const key = (matchId: string) => `duel:${matchId}`;
const HOUSE = { kind: "house" } as const;

/**
 * What the house holds for this duel: entries in, minus what has been paid out under its id; 0 once the house has kept
 * it (the 'fee' closing marker).
 */
export async function duelPot(c: Queryable, matchId: string): Promise<number> {
  const { rows } = await c.query(
    `SELECT COALESCE(sum(p.amount_minor), 0) AS held FROM arena_ledger_transactions t
       JOIN arena_ledger_postings p ON p.tx_id = t.tx_id JOIN arena_ledger_accounts a ON a.ledger_account_id = p.ledger_account_id
      WHERE t.match_id = $1 AND a.kind = 'house' AND a.currency = 'CC' AND a.scope = 'fictitious'
        AND NOT EXISTS (SELECT 1 FROM arena_ledger_transactions k WHERE k.match_id = $1 AND k.kind = 'fee')`,
    [matchId],
  );
  return Math.max(0, Number(rows[0]?.held ?? 0));
}
const fromPot = (amount: number, to: PostingInput["ref"]): PostingInput[] => [
  { ref: HOUSE, currency: "CC", amountMinor: -amount },
  { ref: to, currency: "CC", amountMinor: amount },
];

/** Charges the entry of one signed-in player when the duel starts. Inside the start transaction. */
export async function chargeDuelEntry(
  c: Queryable,
  a: { accountId: string; matchId: string; gameId: string; slot: "A" | "B"; stakeMinor: number },
) {
  if (a.stakeMinor <= 0) return;
  const balance = await ledgerBalance(c, { kind: "player", accountId: a.accountId }, "CC");
  if (balance < a.stakeMinor) throw new PublicAttemptError("INSUFFICIENT_BALANCE", 409);
  await postTransaction(c, {
    kind: "entry", accountId: a.accountId, matchId: a.matchId, requestKey: key(a.matchId),
    detail: { gameId: a.gameId, slot: a.slot, stake: a.stakeMinor },
    postings: [
      { ref: { kind: "player", accountId: a.accountId }, currency: "CC", amountMinor: -a.stakeMinor },
      { ref: HOUSE, currency: "CC", amountMinor: a.stakeMinor },
    ],
  });
}

type Paid = { accountId: string; slot: "A" | "B"; stake: number };

async function entries(c: Queryable, matchId: string): Promise<Paid[]> {
  const { rows } = await c.query(
    `SELECT account_id, detail->>'slot' AS slot, (detail->>'stake')::bigint AS stake FROM arena_ledger_transactions
      WHERE match_id = $1 AND kind = 'entry' AND account_id IS NOT NULL`,
    [matchId],
  );
  return rows.map((r) => ({ accountId: String(r.account_id), slot: r.slot === "B" ? "B" : "A", stake: Number(r.stake) }));
}

/** Pays the duel's pot out once the server has decided it. Inside the resolution transaction; runs once per duel. */
export async function settleDuelMoney(
  c: Queryable,
  d: { matchId: string; gameId: string; platform: Platform; winner: "A" | "B" | null; reason: string },
) {
  const pot = await duelPot(c, d.matchId);
  if (pot <= 0) return;
  const paid = await entries(c, d.matchId);
  if (!paid.length) return;
  const received = new Map<string, number>();
  const winner = d.winner ? paid.find((p) => p.slot === d.winner) : undefined;
  if (!d.winner && d.reason === "exact-tie") {
    for (const p of paid) {
      await postTransaction(c, {
        kind: "refund", accountId: p.accountId, matchId: d.matchId, requestKey: key(d.matchId), detail: { gameId: d.gameId, reason: d.reason },
        postings: fromPot(p.stake, { kind: "player", accountId: p.accountId }),
      });
      received.set(p.accountId, p.stake);
    }
  } else if (winner) {
    // Twice the entry; when the loser played without an account, the house adds the half it never received.
    const prize = winner.stake * 2;
    await postTransaction(c, {
      kind: "prize", accountId: winner.accountId, matchId: d.matchId, requestKey: key(d.matchId), detail: { gameId: d.gameId, reason: d.reason, fromHouse: Math.max(0, prize - pot) },
      postings: fromPot(prize, { kind: "player", accountId: winner.accountId }),
    });
    received.set(winner.accountId, prize);
  } else {
    // Nobody wins (both out), or the winner plays without an account: the house keeps what it held. Recorded as a
    // closing marker (no posting moves: the money is already the house's), so the duel's pot reads 0 afterwards.
    await c.query(
      `INSERT INTO arena_ledger_transactions(tx_id, kind, detail, match_id) VALUES ($3, 'fee', $2::jsonb, $1)`,
      [d.matchId, JSON.stringify({ gameId: d.gameId, reason: d.winner ? "winner-without-account" : d.reason, kept: pot }), randomUUID()],
    );
  }
  const rows: GameResultRow[] = paid.map((p) => ({ accountId: p.accountId, gameId: d.gameId, netMinor: (received.get(p.accountId) ?? 0) - p.stake }));
  await recordGameResults(c, "duel", d.matchId, d.platform, rows);
}

/**
 * Gives the entry back for this player's duels that expired without a second player. The match row is locked and
 * re-checked, so a rival joining at the last moment and the refund never both happen.
 */
export async function refundExpiredDuels(c: Queryable, accountId: string) {
  const { rows } = await c.query(
    `SELECT t.match_id, (t.detail->>'stake')::bigint AS stake FROM arena_ledger_transactions t
       JOIN arena_public_matches p ON p.match_id = t.match_id JOIN arena_matches m ON m.match_id = t.match_id
      WHERE t.kind = 'entry' AND t.account_id = $1 AND p.resolution IS NULL AND m.player_b IS NULL
        AND p.expires_at <= clock_timestamp()
        AND NOT EXISTS (SELECT 1 FROM arena_ledger_transactions r WHERE r.match_id = t.match_id AND r.kind = 'refund')
      ORDER BY t.created_at LIMIT 20
      FOR UPDATE OF p, m`,
    [accountId],
  );
  for (const r of rows) {
    const matchId = String(r.match_id);
    const pot = await duelPot(c, matchId);
    if (pot <= 0) continue;
    await postTransaction(c, {
      kind: "refund", accountId, matchId, requestKey: key(matchId), detail: { reason: "no-rival" },
      postings: fromPot(pot, { kind: "player", accountId }),
    });
  }
}
