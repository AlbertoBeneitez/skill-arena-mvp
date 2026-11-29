"use client";
/**
 * v237 · Solitaire Sprint 1.0.0 played against the server: the deal stays on the server and each move is a command
 * (`useHiddenMatch`). Same table, cards and gestures as the earlier screen; what is legal is computed from the
 * public view, and the server decides. Klondike, draw one, unlimited redeals; solved when every tableau card is face up.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { GameRuntimeProps } from "@/lib/games";
import { hiddenMatchFinish, useHiddenMatch } from "@/lib/verified/useHiddenMatch";
import {
  solitaireFitsTableau,
  solitaireRankOf,
  solitaireSuitOf,
  SOLITAIRE_V1_TIME_LIMIT_MS,
  type SolitairePublicViewV1,
} from "@/lib/verified/solitaireProtocol.v1";
import { gameTone, haptic } from "@/lib/gameFeedback";
import { t as tx, useI18n } from "@/lib/i18n";
import GameScoreboard from "../GameScoreboard";

const SUITS = ["♠", "♥", "♦", "♣"] as const;
const SUIT_CLASS = ["suitSpade", "suitHeart", "suitDiamond", "suitClub"] as const;
const rankLabel = (rank: number) => (rank === 1 ? "A" : rank === 11 ? "J" : rank === 12 ? "Q" : rank === 13 ? "K" : String(rank));

type Source = { type: "waste" } | { type: "tableau"; column: number; index: number };
type Destination = { type: "foundation" } | { type: "tableau"; index: number };

const top = (column: readonly (number | null)[]) => (column.length ? (column[column.length - 1] ?? undefined) : undefined);
const fitsFoundation = (view: SolitairePublicViewV1, card: number) => view.foundations[solitaireSuitOf(card)] === solitaireRankOf(card) - 1;

function cardOf(view: SolitairePublicViewV1, source: Source) {
  return source.type === "waste" ? view.wasteTop : view.tableau[source.column][source.index];
}
/** Legal destinations of a source, from the public view (the server checks again). */
function destinationsOf(view: SolitairePublicViewV1, source: Source | null): Destination[] {
  if (!source) return [];
  const card = cardOf(view, source);
  if (card === null || card === undefined) return [];
  const out: Destination[] = [];
  const last = source.type === "waste" || source.index === view.tableau[source.column].length - 1;
  if (last && fitsFoundation(view, card)) out.push({ type: "foundation" });
  view.tableau.forEach((column, index) => {
    if (source.type === "tableau" && index === source.column) return;
    // A king that already starts its column gains nothing by moving to another empty column.
    if (source.type === "tableau" && source.index === 0 && column.length === 0) return;
    if (solitaireFitsTableau(card, top(column))) out.push({ type: "tableau", index });
  });
  return out;
}
const actionFor = (source: Source, to: Destination) =>
  `${source.type === "waste" ? "W" : `T${source.column}`}>${to.type === "foundation" ? "F" : `T${to.index}`}`;

function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function SolitaireAuthority(props: GameRuntimeProps) {
  useI18n();
  const { session, result, phase, send, refresh } = useHiddenMatch<SolitairePublicViewV1>({ active: props.active, gameId: "solitaire-sprint" });
  const [selected, setSelected] = useState<Source | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const received = useRef({ at: Date.now(), elapsed: 0 });
  const finish = useRef(props.onFinish), finished = useRef(false), timeUpAsked = useRef(false);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ source: Source; id: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number } | null>(null);
  const previous = useRef<SolitairePublicViewV1 | null>(null);

  useEffect(() => { finish.current = props.onFinish; }, [props.onFinish]);
  useEffect(() => { finished.current = false; timeUpAsked.current = false; setSelected(null); previous.current = null; }, [props.active]);
  useEffect(() => {
    if (!session) return;
    received.current = { at: Date.now(), elapsed: session.elapsedMs ?? 0 };
    const before = previous.current, view = session.view;
    previous.current = view;
    if (before && view.moves > before.moves) {
      const up = view.foundations.reduce((n, f) => n + f, 0) > before.foundations.reduce((n, f) => n + f, 0);
      gameTone(up ? "good" : "tap");
      haptic(up ? 5 : 3);
    }
  }, [session]);
  useEffect(() => {
    if (!session || session.status !== "running") return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [session]);
  const limit = session?.timeLimitMs ?? SOLITAIRE_V1_TIME_LIMIT_MS;
  const used = session ? (session.status === "running" ? received.current.elapsed + (now - received.current.at) : (session.elapsedMs ?? 0)) : 0;
  const remaining = limit - used;
  // At the limit the server closes the deal by itself; reading the attempt picks that up.
  useEffect(() => {
    if (session?.status === "running" && remaining <= 0 && !timeUpAsked.current) {
      timeUpAsked.current = true;
      void refresh();
    }
  }, [remaining, session, refresh]);
  useEffect(() => {
    if (!result || finished.current) return;
    const timer = window.setTimeout(() => {
      finished.current = true;
      finish.current(hiddenMatchFinish(result, { won: session?.status === "won", height: session?.view.reach }));
    }, session?.status === "won" ? 900 : 500);
    return () => window.clearTimeout(timer);
  }, [result, session]);

  if (phase === "error" && !session)
    return <div className="detGameSurface solitaireSprint hiddenMatchNote" role="alert"><p>{tx("hidden.error")}</p></div>;
  if (!session) return <div className="detGameSurface solitaireSprint hiddenMatchNote" role="status"><p>{tx("hidden.preparing")}</p></div>;

  const view = session.view;
  const running = session.status === "running" && remaining > 0;
  const busy = phase === "sending";
  const faceDown = view.tableau.reduce((n, column) => n + column.filter((c) => c === null).length, 0);
  const destinations = destinationsOf(view, selected);
  const suggested = (d: Destination) => destinations.some((x) => x.type === d.type && (x.type === "foundation" || (d.type === "tableau" && x.index === d.index)));

  function move(source: Source, to: Destination) {
    setSelected(null);
    void send(actionFor(source, to));
  }
  /** A card that fits a foundation goes there on its own; anything else waits for a destination. */
  function choose(source: Source) {
    if (!running || busy) return;
    if (selected && !(selected.type === source.type && (source.type === "waste" || (selected.type === "tableau" && selected.column === source.column && selected.index === source.index)))) {
      const target: Destination | null = source.type === "tableau" ? { type: "tableau", index: source.column } : null;
      if (target && suggested(target)) return move(selected, target);
    }
    const auto = destinationsOf(view, source).find((d) => d.type === "foundation");
    if (auto) return move(source, auto);
    setSelected(source);
  }
  function tapColumn(index: number) {
    if (selected && running && !busy && suggested({ type: "tableau", index })) move(selected, { type: "tableau", index });
  }
  function draw() {
    if (!running || busy || (!view.stockCount && !view.wasteCount)) return;
    setSelected(null);
    void send("DRAW");
  }
  function cancelDrag() {
    dragRef.current = null;
    setDragOffset(null);
  }
  function startDrag(event: ReactPointerEvent<HTMLElement>, source: Source) {
    if (!running || busy || event.button !== 0 || cardOf(view, source) == null) return;
    suppressClick.current = false;
    dragRef.current = { source, id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function continueDrag(event: ReactPointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const x = event.clientX - drag.x, y = event.clientY - drag.y;
    if (Math.hypot(x, y) > 7) drag.moved = true;
    if (drag.moved) { setSelected(drag.source); setDragOffset({ x, y }); }
  }
  function endDrag(event: ReactPointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const moved = drag.moved || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 7;
    suppressClick.current = moved;
    cancelDrag();
    if (!moved) return;
    let best: Destination | null = null, distance = 65;
    for (const d of destinationsOf(view, drag.source)) {
      const key = d.type === "foundation" ? `foundation-${solitaireSuitOf(cardOf(view, drag.source)!)}` : `tableau-${d.index}`;
      const rect = surfaceRef.current?.querySelector<HTMLElement>(`[data-solitaire-destination="${key}"]`)?.getBoundingClientRect();
      if (!rect) continue;
      const gap = Math.hypot(Math.max(rect.left - event.clientX, 0, event.clientX - rect.right), Math.max(rect.top - event.clientY, 0, event.clientY - rect.bottom));
      if (gap < distance) { best = d; distance = gap; }
    }
    if (best) move(drag.source, best);
    else setSelected(drag.source);
  }
  const click = (action: () => void) => {
    if (suppressClick.current) { suppressClick.current = false; return; }
    action();
  };
  const dragging = (source: Source) =>
    dragOffset && selected && selected.type === source.type && (source.type === "waste" || (selected.type === "tableau" && selected.column === source.column && source.index >= selected.index));
  const face = (card: number) => (
    <>
      <b className={SUIT_CLASS[solitaireSuitOf(card)]}>{rankLabel(solitaireRankOf(card))}</b>
      <span className={SUIT_CLASS[solitaireSuitOf(card)]}>{SUITS[solitaireSuitOf(card)]}</span>
    </>
  );

  return (
    <div ref={surfaceRef} className="detGameSurface solitaireSprint" aria-busy={busy} onPointerCancel={cancelDrag} onLostPointerCapture={cancelDrag}>
      <GameScoreboard className="inFlow" cells={[
        { label: tx("hud.time"), value: clock(remaining), main: true },
        { label: tx("hud.toTurn"), value: String(faceDown) },
      ]} />
      <div className="solitaireTopRow">
        <button type="button" className="solitairePile stock" onClick={draw} aria-label={tx("solitaire.stock")} disabled={!running}>
          {view.stockCount ? "▰" : view.wasteCount ? "↻" : ""}
        </button>
        <button type="button" className={`solitairePile waste ${selected?.type === "waste" ? "selected" : ""}`}
          onClick={() => click(() => view.wasteTop !== null && choose({ type: "waste" }))}
          onPointerDown={(e) => startDrag(e, { type: "waste" })} onPointerMove={continueDrag} onPointerUp={endDrag}
          style={dragging({ type: "waste" }) ? { transform: `translate(${dragOffset!.x}px, ${dragOffset!.y}px)`, zIndex: 30 } : undefined}
          aria-label={tx("solitaire.waste")}>
          {view.wasteTop !== null ? face(view.wasteTop) : ""}
        </button>
        <div className="solitaireFoundations">
          {view.foundations.map((count, suit) => {
            const valid = selected !== null && suggested({ type: "foundation" }) && solitaireSuitOf(cardOf(view, selected)!) === suit;
            return (
              <button key={suit} type="button" className={`solitairePile foundation ${valid ? "validDestination" : ""}`}
                data-solitaire-destination={`foundation-${suit}`}
                onClick={() => valid && selected && move(selected, { type: "foundation" })}
                aria-label={tx("solitaire.foundation", { suit: SUITS[suit] })}>
                {count ? face(suit * 13 + count - 1) : <span className={`ghostSuit ${SUIT_CLASS[suit]}`}>{SUITS[suit]}</span>}
              </button>
            );
          })}
        </div>
      </div>
      <div className="solitaireTableau">
        {view.tableau.map((column, columnIndex) => (
          <div key={columnIndex} className={`solitaireColumn ${suggested({ type: "tableau", index: columnIndex }) ? "validDestination" : ""}`}
            data-solitaire-destination={`tableau-${columnIndex}`} onClick={() => tapColumn(columnIndex)}>
            {column.map((card, index) => {
              const source: Source = { type: "tableau", column: columnIndex, index };
              const isSelected = selected?.type === "tableau" && selected.column === columnIndex && index >= selected.index;
              return (
                <button type="button" key={card === null ? `down-${index}` : `card-${card}`}
                  className={`solitaireCard ${card !== null ? `faceUp ${SUIT_CLASS[solitaireSuitOf(card)]}` : "faceDown"} ${isSelected ? "selected" : ""}`}
                  style={{ top: index * 31, ...(dragging(source) ? { transform: `translate(${dragOffset!.x}px, ${dragOffset!.y}px)`, zIndex: 30 + index } : {}) }}
                  onPointerDown={(e) => card !== null && startDrag(e, source)} onPointerMove={continueDrag} onPointerUp={endDrag}
                  onClick={(e) => { e.stopPropagation(); click(() => (card !== null ? choose(source) : tapColumn(columnIndex))); }}
                  aria-label={card !== null ? `${rankLabel(solitaireRankOf(card))} ${SUITS[solitaireSuitOf(card)]}` : tx("solitaire.faceDown")}>
                  {card !== null ? face(card) : <span>◆</span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {phase === "error" && <p className="hiddenMatchNote" role="alert">{tx("hidden.error")}</p>}
    </div>
  );
}
