"use client";
/**
 * v237 · Paired hidden-information match (Solitaire 1.0.0, Mine Grid 2.0.0) seen from the phone.
 *
 * The server keeps the deal or field (`lib/server/hiddenMatchService.ts`); the phone sends one command per move and
 * only ever receives the public view. Same match pipeline as the other games: the lease is kept alive with the public
 * heartbeat, leaving the screen abandons the attempt (a loss, as for every durable match), and the authoritative result
 * — with the duel's resolution — comes from the server once the game ends (solved, failed or time up).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { HiddenPublicSession } from "./hiddenCommandContracts";
import type { PublicMatchView } from "../publicMatch";
import type { GameResult } from "../types";
import { HEARTBEAT_MS } from "../publicMatch";
import { currentPairing } from "./attemptTransport";
import { currentPlatform } from "../platform";

export type HiddenMatchResult = Readonly<{
  ok: boolean;
  verified: boolean;
  score?: number;
  time_ms?: number;
  won?: boolean;
  failure?: string | null;
  error?: string;
  match?: PublicMatchView | null;
}>;
type Answer<V> = { attempt_id: string; state: string; session: HiddenPublicSession<V> | null; result: HiddenMatchResult | null };
export type HiddenMatchPhase = "idle" | "starting" | "ready" | "sending" | "finishing" | "done" | "error";

const BASE = "/api/verified-match/hidden";
const json = { "Content-Type": "application/json" };

export function useHiddenMatch<V>({ active, gameId }: { active: boolean; gameId: string }) {
  const [session, setSession] = useState<HiddenPublicSession<V> | null>(null),
    [result, setResult] = useState<HiddenMatchResult | null>(null),
    [phase, setPhase] = useState<HiddenMatchPhase>("idle");
  const attempt = useRef<string | null>(null),
    sessionRef = useRef<HiddenPublicSession<V> | null>(null),
    done = useRef(false),
    busy = useRef(false),
    generation = useRef(0);

  const accept = useCallback(
    (epoch: number, answer: Answer<V>) => {
      if (epoch !== generation.current) return;
      if (answer.session && answer.session.gameId === gameId && !("seed" in answer.session)) {
        sessionRef.current = answer.session;
        setSession(answer.session);
      }
      if (answer.result) {
        done.current = true;
        setResult(answer.result);
        setPhase("done");
      } else if (["forfeited", "rejected"].includes(answer.state)) {
        done.current = true;
        setResult({ ok: false, verified: false, error: "ATTEMPT_FORFEITED" });
        setPhase("done");
      } else if (answer.session && answer.session.status !== "running") setPhase("finishing");
      else setPhase("ready");
    },
    [gameId],
  );

  /** Reads the attempt again (after a lost answer, at the time limit, or while the server writes the result). */
  const refresh = useCallback(async () => {
    const id = attempt.current, epoch = generation.current;
    if (!id) return;
    try {
      const response = await fetch(`${BASE}/attempt?id=${encodeURIComponent(id)}`, { cache: "no-store" });
      if (!response.ok) throw new Error("READ_FAILED");
      accept(epoch, (await response.json()) as Answer<V>);
    } catch {
      if (epoch === generation.current && !done.current) setPhase("error");
    }
  }, [accept]);

  useEffect(() => {
    const epoch = ++generation.current;
    attempt.current = null;
    sessionRef.current = null;
    done.current = false;
    busy.current = false;
    setSession(null);
    setResult(null);
    if (!active) {
      setPhase("idle");
      return;
    }
    setPhase("starting");
    const request = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`${BASE}/start`, {
          method: "POST",
          headers: json,
          cache: "no-store",
          signal: request.signal,
          body: JSON.stringify({
            game_id: gameId,
            stake_minor: 0,
            start_key: crypto.randomUUID(),
            platform: currentPlatform(),
            ...(currentPairing() === "solo" ? { solo: true } : {}),
          }),
        });
        if (!response.ok) throw new Error("START_FAILED");
        const answer = (await response.json()) as Answer<V>;
        if (epoch !== generation.current) return;
        attempt.current = answer.attempt_id;
        accept(epoch, answer);
      } catch {
        if (epoch === generation.current && !request.signal.aborted) setPhase("error");
      }
    })();
    // Keeps the lease alive while the player thinks (a silent phone forfeits after CONNECTION_LEASE_MS).
    const beat = window.setInterval(() => {
      const id = attempt.current;
      if (!id || done.current) return;
      void fetch("/api/verified-match/attempt", {
        method: "POST",
        headers: json,
        cache: "no-store",
        body: JSON.stringify({ attempt_id: id, action: "heartbeat" }),
      }).catch(() => undefined);
    }, HEARTBEAT_MS);
    return () => {
      generation.current++;
      request.abort();
      window.clearInterval(beat);
      const id = attempt.current;
      // Leaving an unfinished match abandons it on the server (a loss), like every durable match.
      if (id && !done.current)
        void fetch("/api/verified-match/attempt", {
          method: "POST",
          headers: json,
          keepalive: true,
          body: JSON.stringify({ attempt_id: id, action: "abandon" }),
        }).catch(() => undefined);
    };
  }, [active, gameId, accept]);

  const send = useCallback(
    async (action: string) => {
      const before = sessionRef.current, epoch = generation.current;
      if (!before || before.status !== "running" || busy.current || done.current) return false;
      busy.current = true;
      setPhase("sending");
      try {
        const response = await fetch(`${BASE}/command`, {
          method: "POST",
          headers: json,
          cache: "no-store",
          keepalive: true,
          body: JSON.stringify({ attemptId: before.attemptId, commandId: crypto.randomUUID(), expectedRevision: before.revision, action }),
        });
        if (!response.ok) throw new Error("COMMAND_FAILED");
        accept(epoch, (await response.json()) as Answer<V>);
        return true;
      } catch {
        // A lost answer or a stale revision: the server's state decides.
        await refresh();
        return false;
      } finally {
        if (epoch === generation.current) busy.current = false;
      }
    },
    [accept, refresh],
  );

  // While the server writes the result (or after a time-up it closed by itself), read again until it is there.
  useEffect(() => {
    if (phase !== "finishing") return;
    const timer = window.setTimeout(() => void refresh(), 700);
    return () => window.clearTimeout(timer);
  }, [phase, refresh, session]);

  return { session, result, phase, send, refresh };
}

/** Whether the server plays paired hidden-information matches here (switch and durable storage). */
export async function hiddenMatchesAvailable(signal?: AbortSignal) {
  try {
    const response = await fetch(`${BASE}/start`, { cache: "no-store", signal });
    return response.ok && (await response.json()).available === true;
  } catch {
    return false;
  }
}

/** What a hidden-match screen hands to the app when the server has written the result. */
export function hiddenMatchFinish(result: HiddenMatchResult, fallback: { won: boolean; height?: number }): GameResult {
  return result.verified
    ? {
        won: result.won ?? fallback.won,
        score: result.score ?? 0,
        timeMs: result.time_ms ?? 0,
        verified: true,
        height: fallback.height,
        failureReason: result.failure ?? null,
        serverMatch: result.match ?? undefined,
      }
    : {
        won: false,
        score: 0,
        timeMs: 0,
        verified: false,
        forfeited: result.error === "ATTEMPT_FORFEITED",
        verificationError: result.error ?? "INVALID_REPLAY",
      };
}

