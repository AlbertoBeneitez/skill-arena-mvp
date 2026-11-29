"use client";
/**
 * v238 · Internal panel (owner only): what the app already keeps, with consent applied on the server
 * (lib/server/internalMetrics.ts). Spanish only: it is a tool for the owner, not part of the player's app.
 */
import { useCallback, useEffect, useState } from "react";
import type { InternalMetrics } from "@/lib/server/internalMetrics";
import { GAMES } from "@/lib/games";

type Platform = "all" | "mobile" | "desktop";
const DAYS = [1, 7, 30, 90] as const;
const nameOf = (id: string | null) => (id ? GAMES.find((g) => g.id === id)?.name ?? id : "—");
const pct = (part: number, total: number) => (total ? `${Math.round((part * 100) / total)} %` : "—");
const dur = (ms: number | null | undefined) => {
  if (ms === null || ms === undefined) return "—";
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
};
const when = (iso: string) => new Date(iso).toLocaleString("es-ES", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

function Table({ head, rows, empty, text = [] }: { head: string[]; rows: (string | number)[][]; empty: string; text?: number[] }) {
  if (!rows.length) return <p className="ipEmpty">{empty}</p>;
  return (
    <div className="ipTableWrap">
      <table className="ipTable">
        <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j} className={text.includes(j) ? "ipText" : undefined}>{c}</td>))}</tr>)}</tbody>
      </table>
    </div>
  );
}

export default function InternalPanel() {
  const [days, setDays] = useState<number>(7);
  const [platform, setPlatform] = useState<Platform>("all");
  const [data, setData] = useState<InternalMetrics | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "denied" | "error">("loading");
  const [account, setAccount] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setState("loading");
    try {
      const response = await fetch(`/api/internal/metrics?days=${days}&platform=${platform}`, { cache: "no-store" });
      if (response.status === 404) {
        const session = await fetch("/api/auth/session", { cache: "no-store" }).then((r) => r.json()).catch(() => null);
        setAccount(session?.session?.account ?? null);
        setState("denied");
        return;
      }
      if (!response.ok) throw new Error();
      setData(await response.json());
      setState("ok");
    } catch {
      setState("error");
    }
  }, [days, platform]);
  useEffect(() => { void load(); }, [load]);

  if (state === "denied")
    return (
      <main className="ipPage">
        <h1>Panel interno</h1>
        {account ? (
          <p>Esta cuenta no tiene acceso. Para dártelo, la clave <code>{account}</code> tiene que estar en la variable <code>STUDIO_OWNER_ACCOUNTS</code> de Vercel.</p>
        ) : (
          <p>Entra en la app con tu cuenta y vuelve a abrir esta página.</p>
        )}
      </main>
    );

  const d = data;
  const totalAll = d?.allGames.reduce((n, g) => n + g.matches, 0) ?? 0;
  return (
    <main className="ipPage">
      <header className="ipHead">
        <h1>Panel interno</h1>
        <div className="ipFilters" role="group" aria-label="Periodo y plataforma">
          <label>Periodo
            <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {DAYS.map((n) => <option key={n} value={n}>{n === 1 ? "Último día" : `Últimos ${n} días`}</option>)}
            </select>
          </label>
          <label>Plataforma
            <select value={platform} onChange={(e) => setPlatform(e.target.value as Platform)}>
              <option value="all">Todas</option><option value="mobile">Móvil</option><option value="desktop">Ordenador</option>
            </select>
          </label>
          <button type="button" onClick={() => void load()}>Actualizar</button>
          {d && (
            <button type="button" onClick={() => {
              void navigator.clipboard?.writeText(JSON.stringify(d, null, 1)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
            }}>{copied ? "Copiado" : "Copiar datos"}</button>
          )}
        </div>
      </header>
      {state === "loading" && !d && <p className="ipEmpty" role="status">Cargando…</p>}
      {state === "error" && <p className="ipEmpty" role="alert">No se han podido leer los datos.</p>}
      {d && (
        <>
          <section className="ipCards" aria-label="Resumen">
            <div><b>{d.summary.matches}</b><span>partidas (todas)</span></div>
            <div><b>{d.summary.consented_players}</b><span>jugadores con consentimiento que han jugado</span></div>
            <div><b>{d.summary.consented_accounts}</b><span>cuentas con consentimiento</span></div>
            <div><b>{d.summary.feedback}</b><span>comentarios</span></div>
          </section>
          <p className="ipNote">
            Sin el «sí» de «Ayudar a mejorar los juegos» solo se cuentan partidas por juego. Lo demás sale solo de las
            cuentas que lo han aceptado (consentimiento {d.consentVersion}); quien lo retira deja de aparecer al instante.
          </p>

          <h2>Todas las partidas, por juego</h2>
          <Table head={["Juego", "Partidas", "Terminadas", "Abandonadas", "Rechazadas", "% del total"]} empty="Ninguna partida en el periodo."
            rows={d.allGames.map((g) => [nameOf(g.game_id), g.matches, g.finished, g.abandoned, g.rejected, pct(g.matches, totalAll)])} />

          <h2>Qué engancha (con consentimiento)</h2>
          <Table head={["Juego", "Jugadores", "Partidas", "Por jugador", "Vuelven otro día", "Duración mediana", "Aperturas", "Tiempo medio dentro"]}
            empty="Aún no hay partidas de cuentas con consentimiento."
            rows={d.games.map((g) => [nameOf(g.game_id), g.players, g.matches, g.players ? (g.matches / g.players).toFixed(1) : "—",
              `${g.returning_players} de ${g.players}`, dur(g.median_ms), g.opened, dur(g.avg_ms_in_game)])} />
          {d.openedWithoutMatches.length > 0 && (
            <p className="ipNote">Abiertos sin ninguna partida: {d.openedWithoutMatches.map((o) => `${nameOf(o.game_id)} (${o.opened})`).join(", ")}.</p>
          )}

          <h2>Dónde abandonan (con consentimiento)</h2>
          <Table head={["Juego", "Abandonos", "% de sus partidas", "Al cabo de (mediana)", "Rechazadas"]} empty="Sin datos."
            rows={d.games.filter((g) => g.abandoned || g.rejected).map((g) => [nameOf(g.game_id), g.abandoned, pct(g.abandoned, g.matches), dur(g.median_abandon_ms), g.rejected])} />

          <h2>Por persona (con consentimiento)</h2>
          <Table head={["#", "Nombre", "Partidas", "Días", "Abandonos", "Última", "Juegos (partidas)"]} empty="Sin datos." text={[1, 6]}
            rows={d.people.map((p) => [p.n, p.display_name, p.matches, p.days, p.abandoned, when(p.last_played),
              d.personGames.filter((r) => r.n === p.n).sort((a, b) => b.matches - a.matches)
                .map((r) => `${nameOf(r.game_id)} ${r.matches}${r.abandoned ? ` (${r.abandoned} abandonos)` : ""}`).join(" · ")])} />

          <h2>Partidas por día (con consentimiento)</h2>
          <Table head={["Día", "Partidas", "Jugadores"]} empty="Sin datos."
            rows={d.days.map((r) => [new Date(r.day).toLocaleDateString("es-ES", { weekday: "short", day: "2-digit", month: "short" }), r.matches, r.players])} />

          <h2>Fallos</h2>
          <Table text={[1]} head={["Juego", "Motivo del rechazo", "Partidas"]} empty="El verificador no ha rechazado ninguna partida."
            rows={d.verifierErrors.map((e) => [nameOf(e.game_id), e.error, e.matches])} />
          <Table text={[1]} head={["Dónde", "Tipo de error", "Veces", "Personas", "Última"]} empty="Ningún error en el navegador (solo se ven los de cuentas con consentimiento)."
            rows={d.clientErrors.map((e) => [e.where, e.name, e.events, e.players, when(e.last_seen)])} />

          <h2>Comentarios</h2>
          {d.feedback.length ? (
            <ol className="ipFeedback">
              {d.feedback.map((f, i) => (
                <li key={i}>
                  <p>{f.body}</p>
                  <small>{when(f.created_at)} · {f.display_name ?? "sin cuenta"} · {f.screen}{f.game_id ? ` · ${nameOf(f.game_id)}` : ""} · {f.platform === "mobile" ? "móvil" : "ordenador"} · v{f.app_version}</small>
                </li>
              ))}
            </ol>
          ) : <p className="ipEmpty">Ningún comentario en el periodo.</p>}
          <p className="ipNote">Generado {when(d.generatedAt)}.</p>
        </>
      )}
    </main>
  );
}
