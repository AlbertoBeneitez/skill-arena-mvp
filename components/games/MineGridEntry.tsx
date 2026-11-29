"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { GameRuntimeProps } from "@/lib/games";
import GameLoading from "../GameLoading";
import { hiddenMatchesAvailable } from "@/lib/verified/useHiddenMatch";
const Authority = dynamic(() => import("./MineGridAuthority"));
const Legacy = dynamic(() => import("./MineGrid"));
/**
 * v237 · Mine Grid 2.0.0 is played against the server: paired matches (same field for both players) when the server
 * offers them, else the server training, else the earlier local field as practice.
 */
export default function MineGridEntry(props: GameRuntimeProps) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [paired, setPaired] = useState<boolean | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void hiddenMatchesAvailable(controller.signal).then((ok) => !controller.signal.aborted && setPaired(ok));
    void fetch("/api/hidden-game/start", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => response.json())
      .then((value) => {
        if (!controller.signal.aborted)
          setAvailable(value.available === true && value.durable === true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setAvailable(false);
      });
    return () => controller.abort();
  }, []);
  if (paired === null || (!paired && available === null)) return <GameLoading />;
  if (paired) return <Authority {...props} transport="match" />;
  return available ? <Authority {...props} transport="training" /> : <Legacy {...props} />;
}
