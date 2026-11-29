"use client";
import type { ReactNode } from "react";
import { t, useI18n } from "@/lib/i18n";
import UiIcon from "../UiIcon";

export type AvatarSection = "profile" | "ranking" | "notices";

/**
 * v234 · The avatar tab (Perfil · Ranking · Avisos), taken out of DemoApp (owner, 29-nov-2026). The ranking, the notices
 * and the lower blocks of Perfil come in as slots, so this file only lays the tab out.
 */
export default function ProfileScreen(p: {
  className: string;
  section: AvatarSection;
  onSection: (s: AvatarSection) => void;
  noticesOn: boolean;
  unread: number;
  playerName: string;
  avatarSrc: string;
  netEarnings: number;
  netText: string;
  chartPoints: string;
  stats: { played: number; wins: number; winRate: number; streak: number };
  onEdit: () => void;
  ranking: ReactNode;
  notices: ReactNode;
  children: ReactNode;
}) {
  useI18n();
  const sign = p.netEarnings > 0 ? "+" : "";
  return (
    <section className={p.className} aria-label={t("profile.aria")}>
      <h1 className="visuallyHidden">{t("profile.title")}</h1>
      <nav className="avatarSections" aria-label={t("profile.sections")}>
        <button type="button" aria-pressed={p.section === "profile"} onClick={() => p.onSection("profile")}>{t("profile.tabProfile")}</button>
        <button type="button" aria-pressed={p.section === "ranking"} onClick={() => p.onSection("ranking")}>{t("profile.tabRanking")}</button>
        {p.noticesOn && (
          <button type="button" aria-pressed={p.section === "notices"} onClick={() => p.onSection("notices")}
            aria-label={p.unread ? t("notice.bellUnread", { n: p.unread }) : undefined}>
            {t("notice.title")}{p.unread > 0 && <i className="gxNoticeDot" aria-hidden="true">{p.unread > 9 ? "9+" : p.unread}</i>}
          </button>
        )}
      </nav>
      {p.section === "notices" && p.noticesOn ? p.notices : p.section === "ranking" ? p.ranking : <>
        {/* v178: the profile card itself edits the name and avatar (the separate rows are gone). */}
        <button type="button" className="profileStrip" onClick={p.onEdit} aria-label={`${p.playerName} · ${t("profile.editProfile")}`}><span className="profileAvatar"><img src={p.avatarSrc} alt="" /></span><div><span className="profileNameRow"><strong>{p.playerName}</strong><span className="profileEdit" aria-hidden="true"><UiIcon name="pencil" size={10} /></span></span><span className="profileNet">{t("profile.netLabel")} <b className={p.netEarnings < 0 ? "negative" : ""} dir="ltr">{sign}{p.netText}</b></span></div></button>

        <div className="chartPanel">
          <div className="chartHead"><span>{t("profile.netProfit")}</span><strong dir="ltr">{sign}{p.netText}</strong></div>
          <svg className="earningsChart" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={t("profile.chartAria")}>
            <line x1="0" y1="50" x2="100" y2="50" className="zeroLine" />
            <polyline points={p.chartPoints} className="profitLine" />
          </svg>
          <div className="chartAxis" dir="ltr"><span>{t("profile.chartStart")}</span><span>{t("profile.chartNow")}</span></div>
        </div>

        <div className="profileStats" aria-label={t("profile.stats")}>
          <div><b>{p.stats.played}</b><span>{t("profile.played")}</span></div>
          <div><b>{p.stats.wins}</b><span>{t("profile.wins")}</span></div>
          <div><b>{p.stats.winRate}%</b><span>{t("profile.winRate")}</span></div>
          <div><b>{p.stats.streak}</b><span>{t("profile.streak")}</span></div>
        </div>
        {p.children}
      </>}
    </section>
  );
}
