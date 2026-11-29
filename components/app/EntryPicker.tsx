"use client";
import { COIN_SYMBOL, formatNumber, t, useI18n } from "@/lib/i18n";
import { STAKES, prizeForStake, type Stake } from "@/lib/games";

/**
 * v236 · Entry of the catalogue duels (owner, 29-nov-2026: «soluciona lo que puedas»). Since v174 the catalogue had no
 * way to choose one, so every duel was free and the duel money of v233 never moved. Fictitious balance only; the
 * rules show before the player taps a game (AGENTS.md › rules published before playing). Games of chance are always
 * played without entry (the catalogue and the server both enforce it).
 */
export default function EntryPicker({ value, balance, onChange }: { value: Stake; balance: number; onChange: (s: Stake) => void }) {
  useI18n();
  return (
    <div className="gxEntry">
      <div className="gxEntryRow" role="radiogroup" aria-label={t("home.entryLabel")}>
        <span className="gxEntryLabel" aria-hidden="true">{t("home.entryLabel")}</span>
        {STAKES.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={value === s} disabled={s > balance} onClick={() => onChange(s)}>
            {s === 0 ? t("home.entryFree") : `${formatNumber(s)}\u00a0${COIN_SYMBOL}`}
          </button>
        ))}
      </div>
      {value > 0 && <p className="gxEntryRule">{t("home.entryRule", { prize: `${formatNumber(prizeForStake(value))}\u00a0${COIN_SYMBOL}` })}</p>}
    </div>
  );
}
