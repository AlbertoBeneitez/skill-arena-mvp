"use client";
import { t, useI18n } from "@/lib/i18n";
import { PRODUCT_NAME } from "@/lib/productIdentity";
import UiIcon from "../UiIcon";
import SoundMenu from "../SoundMenu";

/** v234 · The header and the tab bar around every tab, taken out of DemoApp (owner, 29-nov-2026). */

export function AppHeader({ musicOn, offline, balanceText, walletOpen, onLogo, onToggleSound, onToggleNet, onWallet, onSettings }: {
  musicOn: boolean;
  offline: boolean;
  balanceText: string;
  walletOpen: boolean;
  onLogo: () => void;
  onToggleSound: () => void;
  onToggleNet: () => void;
  onWallet: () => void;
  onSettings: () => void;
}) {
  useI18n();
  return (
    <header className="appHeader">
      <button className="logoButton" onClick={onLogo}><span>{PRODUCT_NAME}</span></button>
      <div className="appHeaderActions">
        <SoundMenu variant="header" musicOn={musicOn} onToggleSound={onToggleSound} />
        <button className={`netToggle gxIconBtn gxHeadBtn ${offline ? "off" : "on"}`} type="button" aria-pressed={!offline}
          aria-label={t(offline ? "net.offlineSwitch" : "net.onlineSwitch")} title={t(offline ? "net.offline" : "net.online")}
          onClick={onToggleNet}>
          <UiIcon name="network" /><i className="gxLed" aria-hidden="true" />
        </button>
        <button className="balanceChip gxHeadBtn" aria-label={t("shell.fictitiousBalance", { amount: balanceText })} aria-haspopup="dialog" aria-expanded={walletOpen} onClick={onWallet}><UiIcon name="coins" size={17} className="gxBalanceCoin" /><b>{balanceText}</b></button>
        <button className="settingsGear gxIconBtn gxHeadBtn" type="button" aria-label={t("common.settings")} onClick={onSettings}>
          <UiIcon name="gear" />
        </button>
      </div>
    </header>
  );
}

export type Tab = "home" | "group" | "profile";

/** Tapping the tab you are on takes you to its start (`onSameTab`, v233). */
export function TabBar({ current, avatarSrc, playerName, unread, onTab, onSameTab }: {
  current: string;
  avatarSrc: string;
  playerName: string;
  unread: number;
  onTab: (tab: Tab) => void;
  onSameTab: () => void;
}) {
  useI18n();
  const go = (tab: Tab) => (current === tab ? onSameTab() : onTab(tab));
  const props = (tab: Tab) => ({ className: current === tab ? "active" : "", "aria-current": current === tab ? ("page" as const) : undefined, onClick: () => go(tab) });
  return (
    <nav className="bottomNav bottomNavThree gxTabBar" aria-label={t("nav.main")}>
      <button {...props("home")}>
        <span className="gxTabGlyph"><UiIcon name="games" size={24} /></span><em className="gxTabLabel">{t("nav.games")}</em>
      </button>
      <button {...props("group")}>
        <span className="gxTabGlyph"><UiIcon name="group" size={24} /></span><em className="gxTabLabel">{t("nav.group")}</em>
      </button>
      <button {...props("profile")}>
        <span className="gxTabGlyph gxTabAvatar"><img src={avatarSrc} alt="" />{unread > 0 && <i className="gxNoticeDot gxNoticeDotTab" aria-label={t("notice.bellUnread", { n: unread })}>{unread > 9 ? "9+" : unread}</i>}</span><em className="gxTabLabel navName">{playerName || t("nav.avatar")}</em>
      </button>
    </nav>
  );
}
