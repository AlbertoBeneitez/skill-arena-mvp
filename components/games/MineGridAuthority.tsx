"use client";
import { useEffect, useRef, useState } from "react";
import type { GameRuntimeProps } from "@/lib/games";
import { useHiddenAttempt } from "@/lib/verified/useHiddenAttempt";
import { hiddenMatchFinish, useHiddenMatch } from "@/lib/verified/useHiddenMatch";
import { mineAction } from "@/lib/verified/mineGridProtocol.v1";
import type { MinePublicViewV2 } from "@/lib/verified/mineGridProtocol.v2";
import { gameTone, haptic } from "@/lib/gameFeedback";
import { t as tx, useI18n } from "@/lib/i18n";
import SegmentDigits, { SegmentGlowFilter } from "../SegmentDigits";
import GameScoreboard from "../GameScoreboard";
export default function MineGridAuthority(props: GameRuntimeProps & { transport: "training" | "match" }) {
  useI18n();
  const paired = props.transport === "match";
  // Both hooks are always called (rules of hooks); only the chosen transport is active.
  const training = useHiddenAttempt<MinePublicViewV2>({ active: props.active && !paired, gameId: "mine-grid" });
  const match = useHiddenMatch<MinePublicViewV2>({ active: props.active && paired, gameId: "mine-grid" });
  const { session, send } = paired ? match : training;
  const phase = paired ? (match.phase === "error" && !match.session ? "error" : match.phase === "sending" ? "sending" : "ready") : training.phase;
  const result = paired ? match.result : null;
  const
    [flagMode, setFlagMode] = useState(false),
    [dismissed, setDismissed] = useState(false),
    hold = useRef<{ timer: number; index: number; fired: boolean } | null>(null);
  const finish = useRef(props.onFinish),
    finished = useRef(false),
    last = useRef<{ revision: number; score: number } | null>(null);
  useEffect(() => {
    finish.current = props.onFinish;
  }, [props.onFinish]);
  useEffect(() => {
    finished.current = false;
    last.current = null;
    setFlagMode(false);
    setDismissed(false);
  }, [props.active]);
  useEffect(() => {
    if (!session) return;
    const previous = last.current;
    last.current = {
      revision: session.revision,
      score: session.score,
    };
    if (previous && session.revision > previous.revision) {
      gameTone(
        session.view.event === "BOMB"
          ? "bad"
          : session.score > previous.score
            ? "good"
            : "tap",
      );
      haptic(session.view.event === "BOMB" ? [12, 12, 18] : 3);
    }
    // Won: carry on automatically. Lost: the board stays until the player continues.
    // A paired match waits for the server's result (and the duel's resolution) instead.
    if (!paired && session.status === "won" && session.verified && !finished.current) {
      const timer = setTimeout(() => {
        finished.current = true;
        finish.current({
          won: session.status === "won",
          score: session.score,
          timeMs: 0,
          verified: true,
          height: session.view.reach,
          failureReason: session.failure,
        });
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [session, paired]);
  useEffect(() => {
    if (!paired || !result || finished.current) return;
    // Lost on the board: it stays until the player continues; anything else carries on by itself.
    if (session?.status === "failed" && result.verified) return;
    const timer = setTimeout(() => {
      finished.current = true;
      finish.current(hiddenMatchFinish(result, { won: session?.status === "won", height: session?.view.reach }));
    }, 600);
    return () => clearTimeout(timer);
  }, [paired, result, session]);
  const finishNow = () => {
    if (!session || finished.current) return;
    if (paired) {
      if (!result) return;
      finished.current = true;
      finish.current(hiddenMatchFinish(result, { won: session.status === "won", height: session.view.reach }));
      return;
    }
    finished.current = true;
    finish.current({
      won: session.status === "won",
      score: session.score,
      timeMs: 0,
      verified: true,
      height: session.view.reach,
      failureReason: session.failure,
    });
  };
  if (phase === "unavailable")
    return (
      <div className="detGameSurface mineGridGame hiddenMineEmpty">
        <h2>{tx("mine.unavailable")}</h2>
      </div>
    );
  if (phase === "error")
    return (
      <div className="detGameSurface mineGridGame hiddenMineEmpty" role="alert">
        <h2>{tx("mine.recoverError")}</h2>
      </div>
    );
  if (!session)
    return (
      <div className="detGameSurface mineGridGame hiddenMineEmpty" role="status">
        {tx("mine.preparing")}
      </div>
    );
  // v237 · Same look as the earlier local field (scoreboard, glowing digits, OPEN/FLAG keys); the state is the
  // server's public view. No instruction text: the golden start cell is the only cue.
  const view = session.view,
    busy = phase === "sending",
    running = session.status === "running",
    flags = view.flagged.filter(Boolean).length,
    lost = session.status === "failed";
  return (
    <div className="detGameSurface mineGridGame mineGridAdvanced mineGridDigital" aria-label="Mine Grid" aria-busy={busy}>
      <GameScoreboard className="mineScoreboard" cells={[
        { label: tx("hud.points"), value: String(session.score), main: true },
        { label: tx("hud.mines"), value: String(Math.max(0, view.mines - flags)) },
        { label: tx("hud.lives"), value: "♥".repeat(Math.max(0, view.lives)) || "0", alert: view.lives <= 1 },
      ]} />
      <svg className="mineSegDefs" width="0" height="0" aria-hidden="true" focusable="false"><defs><SegmentGlowFilter id="mineSegGlow" /></defs></svg>
      <div className="mineGridBoard" style={{ gridTemplateColumns: `repeat(${view.cols}, 1fr)` }} aria-label={tx("mine.field")}>
        {view.cells.map((value, index) => {
          const open = value !== null, isFlagged = view.flagged[index], isStart = !view.started && index === view.startIndex;
          return (
            <button
              key={index}
              type="button"
              data-index={index}
              className={`mineCell ${open ? "open" : ""} ${value === -1 ? "mine hit" : ""} ${isStart ? "startCell" : ""} ${isFlagged ? "flagged" : ""}`}
              disabled={busy || !running || open || (!view.started && !isStart) || (!flagMode && isFlagged)}
              aria-label={isStart ? tx("mine.start") : value === null ? (isFlagged ? tx("mine.flagged") : tx("mine.cellHidden", { n: index + 1 })) : value === -1 ? tx("mine.cellMine", { n: index + 1 }) : tx("mine.cellValue", { n: index + 1, v: value })}
              onPointerDown={() => {
                if (!view.started || busy || !running || open) return;
                if (hold.current) window.clearTimeout(hold.current.timer);
                const h = { index, fired: false, timer: 0 };
                h.timer = window.setTimeout(() => {
                  h.fired = true;
                  haptic([6, 20, 6]);
                  void send(mineAction("FLAG", index));
                }, 380);
                hold.current = h;
              }}
              onPointerUp={() => hold.current && window.clearTimeout(hold.current.timer)}
              onPointerLeave={() => { if (hold.current && !hold.current.fired) window.clearTimeout(hold.current.timer); }}
              onPointerCancel={() => { if (hold.current && !hold.current.fired) window.clearTimeout(hold.current.timer); }}
              onContextMenu={(event) => event.preventDefault()}
              onClick={() => {
                if (hold.current?.fired && hold.current.index === index) { hold.current = null; return; }
                void send(mineAction(flagMode ? "FLAG" : "OPEN", index));
              }}
            >
              {isFlagged && !open
                ? <svg className="mineFlagIcon" viewBox="0 0 20 20" aria-hidden="true"><path d="M6 17V3" /><path d="M6.5 3.5h8.5l-2.4 3.2 2.4 3.3H6.5z" /></svg>
                : value === -1
                  ? <svg className="mineBombIcon" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="4.6" /><path d="M10 1.8v3M10 15.2v3M1.8 10h3M15.2 10h3M4.2 4.2l2.1 2.1M13.7 13.7l2.1 2.1M4.2 15.8l2.1-2.1M13.7 6.3l2.1-2.1" /></svg>
                  : value ? <SegmentDigits value={String(value)} filterId="mineSegGlow" ghost={false} className={`mineN mineN${value}`} />
                    : isStart ? <i className="mineStartDot" aria-hidden="true" /> : ""}
            </button>
          );
        })}
      </div>
      <div className="mineModeControl">
        {lost && !dismissed ? (
          <button type="button" className="active" onClick={finishNow} disabled={paired && !result}>{tx("mine.seeResult")}</button>
        ) : view.started ? (
          <>
            <button type="button" className={!flagMode ? "active" : ""} aria-pressed={!flagMode} onClick={() => setFlagMode(false)}>
              <i className="mineLed" aria-hidden="true" />{tx("mine.open")}
            </button>
            <button type="button" className={flagMode ? "active" : ""} aria-pressed={flagMode} onClick={() => setFlagMode(true)}>
              <i className="mineLed" aria-hidden="true" />{tx("mine.flag")}
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
