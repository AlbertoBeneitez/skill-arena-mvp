"use client";
import { useEffect, useState } from "react";
import { formatMoney, formatNumber, t, useI18n } from "@/lib/i18n";
import { portraitSrc } from "@/lib/avatars";
import type { Platform } from "@/lib/platform";
import type { RankingPeriod } from "@/lib/rankingPeriod";

type Entry = { position: number; name: string; avatar: number; netMinor: number; played: number; you: boolean };
type Page = { entries: Entry[]; you: Entry | null };
type Load = { key: string; status: "loading" | "ready" | "unavailable"; page?: Page };

const money = (minor: number) => `${minor > 0 ? "+" : minor < 0 ? "−" : ""}${formatMoney(Math.abs(minor) / 100)}`;

/**
 * v233 · Fictitious-balance ranking (owner, 28-nov-2026): what each player has won or lost with the fictitious balance
 * in duels and competitions, for one game or for all of them (`game` = "all"), over a period and on this platform.
 * The server computes it (app/api/rankings/fictitious); this only shows it.
 */
export default function FictitiousRanking({ game, period, platform }: { game: string; period: RankingPeriod; platform: Platform }) {
  useI18n();
  const key = `${game}|${period}|${platform}`;
  const [load, setLoad] = useState<Load>({ key, status: "loading" });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoad({ key, status: "loading" });
    const params = new URLSearchParams({ game, period, platform });
    fetch(`/api/rankings/fictitious?${params}`, { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        const data = await r.json().catch(() => null);
        if (controller.signal.aborted) return;
        if (!r.ok || !data || !Array.isArray(data.entries)) setLoad({ key, status: "unavailable" });
        else setLoad({ key, status: "ready", page: data as Page });
      })
      .catch(() => { if (!controller.signal.aborted) setLoad({ key, status: "unavailable" }); });
    return () => controller.abort();
  }, [key, game, period, platform, retry]);
  const visible = load.key === key ? load : { key, status: "loading" as const };
  const page = visible.status === "ready" ? visible.page : undefined;
  return (
    <section className="rankingScreen fictitiousRanking" aria-label={t("ranking.kindFictitious")}>
      {visible.status === "loading" && <p role="status">{t("ranking.loading")}</p>}
      {visible.status === "unavailable" && (
        <div className="rankingEmpty" role="status">
          <h2>{t("ranking.unavailable")}</h2>
          <button type="button" onClick={() => setRetry((n) => n + 1)}>{t("common.retry")}</button>
        </div>
      )}
      {page && (page.entries.length === 0 ? (
        <div className="rankingEmpty" role="status"><p>{t("ranking.fictitiousEmpty")}</p></div>
      ) : (
        <div className="rankingTableWrap">
          <table className="rankingTable fictitiousRankingTable">
            <caption>{t("ranking.fictitiousCaption")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("ranking.position")}</th>
                <th scope="col">{t("ranking.player")}</th>
                <th scope="col">{t("ranking.netProfit")}</th>
              </tr>
            </thead>
            <tbody>
              {page.entries.map((row, i) => (
                <tr key={`${row.position}-${row.name}-${i}`} className={row.you ? "you" : undefined}>
                  <td>#{row.position}</td>
                  <td>
                    <span className="rankingPlayer">
                      <img className="gameRankingAvatar" src={portraitSrc(row.avatar, "-s")} alt="" width={28} height={28} loading="lazy" />
                      <span className="fictitiousName"><span title={row.name}>{row.name}</span><small>{t("ranking.played")}: {formatNumber(row.played)}</small></span>
                    </span>
                  </td>
                  <td dir="ltr" className={row.netMinor < 0 ? "rankingNegative" : row.netMinor > 0 ? "rankingPositive" : undefined}>{money(row.netMinor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      {page && (
        <section className="rankingOwnPosition" aria-label={t("ranking.yourPosition")}>
          <h2>{t("ranking.yourPosition")}</h2>
          <p>{page.you ? `#${page.you.position} · ${money(page.you.netMinor)}` : t("ranking.youNone")}</p>
        </section>
      )}
    </section>
  );
}
