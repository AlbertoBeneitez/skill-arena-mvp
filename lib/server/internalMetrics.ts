/**
 * v238 · Internal panel (owner only). Built from what the app already keeps; nothing new is recorded for it.
 *
 * Consent (privacy policy, «Medición del uso»): without the player's «yes» the app only COUNTS matches per game
 * (to run the service and share income with studios). So:
 *  - «Todas las partidas»: per game, how many matches and how they ended (finished, lost by leaving, refused by the
 *    verifier). Counts only; no person, no time.
 *  - Everything per person, durations, abandons, opened games, time in a game and browser errors: only accounts whose
 *    latest decision is «yes» for the current consent version. Withdrawing it takes them out of the panel at once.
 *  - Comments: what players chose to send.
 * Platforms are never mixed when one is chosen.
 */
import type { Pool } from "pg";
import { ANALYTICS_CONSENT_VERSION, ANALYTICS_PURPOSE } from "@/lib/events";

export type MetricsQuery = { days: number; platform: "all" | "mobile" | "desktop" };
export const METRIC_DAYS = [1, 7, 30, 90] as const;

const CONSENTED = `
  consented AS (
    SELECT account_id FROM (
      SELECT DISTINCT ON (account_id) account_id, granted, version
        FROM arena_consents WHERE purpose = $3 ORDER BY account_id, consent_id DESC
    ) d WHERE granted AND version = $4
  )`;
/** One row per attempt in the period and platform, with how it ended and how long it took. */
const ATTEMPTS = `
  att AS (
    SELECT a.attempt_id, a.account_id, m.game_id, pm.platform, a.started_at,
           CASE WHEN a.state = 'verified' THEN 'finished'
                WHEN a.state = 'forfeited' OR (a.record ->> 'record_kind') = 'abandoned' THEN 'abandoned'
                WHEN a.state = 'rejected' THEN 'rejected' ELSE 'open' END AS outcome,
           COALESCE((a.response ->> 'time_ms')::double precision,
                    EXTRACT(EPOCH FROM (a.record_received_at - a.started_at)) * 1000) AS ms,
           a.response ->> 'error' AS error
      FROM arena_public_attempts a
      JOIN arena_matches m USING (match_id)
      JOIN arena_public_matches pm USING (match_id)
     WHERE a.started_at >= now() - make_interval(days => $1)
       AND ($2 = 'all' OR pm.platform = $2)
  )`;

export async function internalMetrics(pool: Pool, q: MetricsQuery) {
  const args = [q.days, q.platform, ANALYTICS_PURPOSE, ANALYTICS_CONSENT_VERSION];
  const run = async (sql: string) => (await pool.query(`WITH ${CONSENTED}, ${ATTEMPTS} ${sql}`, args)).rows;
  const [summary, allGames, games, people, personGames, days, opens, clientErrors, verifierErrors] = await Promise.all([
    run(`SELECT (SELECT count(*) FROM att)::int AS matches,
                (SELECT count(*) FROM consented)::int AS consented_accounts,
                (SELECT count(DISTINCT account_id) FROM att WHERE account_id IN (SELECT account_id FROM consented))::int AS consented_players,
                (SELECT count(*) FROM att WHERE account_id IN (SELECT account_id FROM consented))::int AS consented_matches`),
    // All matches: counts only.
    run(`SELECT game_id, count(*)::int AS matches,
                count(*) FILTER (WHERE outcome = 'finished')::int AS finished,
                count(*) FILTER (WHERE outcome = 'abandoned')::int AS abandoned,
                count(*) FILTER (WHERE outcome = 'rejected')::int AS rejected
           FROM att GROUP BY game_id ORDER BY matches DESC, game_id`),
    // With consent: what hooks and where people leave.
    run(`SELECT game_id, count(DISTINCT account_id)::int AS players, count(*)::int AS matches,
                count(*) FILTER (WHERE outcome = 'abandoned')::int AS abandoned,
                count(*) FILTER (WHERE outcome = 'rejected')::int AS rejected,
                round(percentile_cont(0.5) WITHIN GROUP (ORDER BY ms) FILTER (WHERE outcome = 'finished'))::int AS median_ms,
                round(percentile_cont(0.5) WITHIN GROUP (ORDER BY ms) FILTER (WHERE outcome = 'abandoned'))::int AS median_abandon_ms,
                (SELECT count(*) FROM (SELECT account_id FROM att b WHERE b.game_id = att.game_id AND b.account_id IN (SELECT account_id FROM consented)
                   GROUP BY account_id HAVING count(DISTINCT b.started_at::date) >= 2) r)::int AS returning_players
           FROM att WHERE account_id IN (SELECT account_id FROM consented)
          GROUP BY game_id ORDER BY matches DESC, game_id`),
    run(`SELECT att.account_id, acc.display_name, count(*)::int AS matches, count(DISTINCT game_id)::int AS games,
                count(DISTINCT started_at::date)::int AS days,
                count(*) FILTER (WHERE outcome = 'abandoned')::int AS abandoned, max(started_at) AS last_played
           FROM att JOIN arena_accounts acc USING (account_id)
          WHERE att.account_id IN (SELECT account_id FROM consented)
          GROUP BY att.account_id, acc.display_name ORDER BY matches DESC LIMIT 200`),
    run(`SELECT account_id, game_id, count(*)::int AS matches,
                count(*) FILTER (WHERE outcome = 'abandoned')::int AS abandoned
           FROM att WHERE account_id IN (SELECT account_id FROM consented)
          GROUP BY account_id, game_id`),
    run(`SELECT started_at::date AS day, count(*)::int AS matches, count(DISTINCT account_id)::int AS players
           FROM att WHERE account_id IN (SELECT account_id FROM consented)
          GROUP BY 1 ORDER BY 1`),
    // Games opened and time spent in them (events exist only with consent; checked again here).
    run(`SELECT e.game_id, count(*) FILTER (WHERE e.kind = 'game_opened')::int AS opened,
                round(avg((e.data ->> 'ms')::double precision) FILTER (WHERE e.kind = 'game_left'))::int AS avg_ms_in_game
           FROM arena_events e
          WHERE e.game_id IS NOT NULL AND e.occurred_at >= now() - make_interval(days => $1)
            AND ($2 = 'all' OR e.platform = $2) AND e.account_id IN (SELECT account_id FROM consented)
          GROUP BY e.game_id`),
    run(`SELECT e.data ->> 'where' AS "where", e.data ->> 'name' AS name, count(*)::int AS events,
                count(DISTINCT e.account_id)::int AS players, max(e.occurred_at) AS last_seen
           FROM arena_events e
          WHERE e.kind = 'client_error' AND e.occurred_at >= now() - make_interval(days => $1)
            AND ($2 = 'all' OR e.platform = $2) AND e.account_id IN (SELECT account_id FROM consented)
          GROUP BY 1, 2 ORDER BY events DESC LIMIT 50`),
    // Matches the verifier refused: counts by game and reason, no person (running the service).
    run(`SELECT game_id, COALESCE(error, 'sin código') AS error, count(*)::int AS matches
           FROM att WHERE outcome = 'rejected' GROUP BY 1, 2 ORDER BY matches DESC LIMIT 50`),
  ]);
  const feedback = (await pool.query(
    `SELECT f.created_at, f.platform, f.app_version, f.screen, f.game_id, f.body, acc.display_name
       FROM arena_feedback f LEFT JOIN arena_accounts acc ON acc.account_id = f.account_id AND acc.deleted_at IS NULL
      WHERE f.created_at >= now() - make_interval(days => $1) AND ($2 = 'all' OR f.platform = $2)
      ORDER BY f.created_at DESC LIMIT 200`, [q.days, q.platform])).rows;
  // Person × game without exposing account ids to the page: people are numbered in the order shown.
  const index = new Map(people.map((p, i) => [p.account_id as string, i]));
  return {
    generatedAt: new Date().toISOString(),
    query: q,
    consentVersion: ANALYTICS_CONSENT_VERSION,
    summary: { ...summary[0], feedback: feedback.length },
    allGames,
    games: games.map((g) => ({ ...g, ...(opens.find((o) => o.game_id === g.game_id) ?? { opened: 0, avg_ms_in_game: null }) })),
    openedWithoutMatches: opens.filter((o) => !games.some((g) => g.game_id === o.game_id)),
    people: people.map(({ account_id: _id, ...p }, i) => ({ n: i + 1, ...p })),
    personGames: personGames.filter((r) => index.has(r.account_id)).map(({ account_id, ...r }) => ({ n: index.get(account_id)! + 1, ...r })),
    days,
    clientErrors,
    verifierErrors,
    feedback,
  };
}
export type InternalMetrics = Awaited<ReturnType<typeof internalMetrics>>;
