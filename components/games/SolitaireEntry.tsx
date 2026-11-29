"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { GameRuntimeProps } from "@/lib/games";
import { hiddenMatchesAvailable } from "@/lib/verified/useHiddenMatch";
import GameLoading from "../GameLoading";
const Authority = dynamic(() => import("./SolitaireAuthority"));
const Legacy = dynamic(() => import("./SolitaireSprint"));
/**
 * v237 · Solitaire 1.0.0 is played against the server (same deal for both players, kept secret there). Where the
 * server does not offer hidden matches (local development without PostgreSQL), the earlier local table stays as
 * practice; its result is never treated as verified.
 */
export default function SolitaireEntry(props: GameRuntimeProps) {
  const [available, setAvailable] = useState<boolean | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void hiddenMatchesAvailable(controller.signal).then((ok) => !controller.signal.aborted && setAvailable(ok));
    return () => controller.abort();
  }, []);
  if (available === null) return <GameLoading />;
  return available ? <Authority {...props} /> : <Legacy {...props} />;
}
