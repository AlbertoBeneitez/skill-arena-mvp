"use client";
import { t, useI18n, type MessageKey } from "@/lib/i18n";
import { visibleProviders, type AuthProviderInfo } from "@/lib/authProviders";
import { PRODUCT_NAME } from "@/lib/productIdentity";
import type { DocId } from "@/lib/i18n/docs";
import AtomScene from "../AtomScene";
import LanguagePicker from "../LanguagePicker";
import ProviderLogo from "../ProviderLogo";
import DocSheet from "../DocSheet";

/** v234 · First screens before the app (welcome and «Hola de nuevo»), taken out of DemoApp (owner, 29-nov-2026). */

const Wordmark = () => (
  <h1 className="wordmark gxWordmark" aria-label={PRODUCT_NAME}>
    {PRODUCT_NAME.split(" ").map((word) => <span key={word}>{word}</span>)}
  </h1>
);

/**
 * v235 · First five minutes of a friend (owner, 29-nov-2026): the first sign-in button is the main action (mint); the
 * other sign-ins appear only when they work on this server (`live`, once known); entering without an account is a
 * quiet text link that says what it means, instead of a big «Iniciar sesión» that did not sign anyone in.
 */
export function WelcomeScreen({ providerNotice, authMessage, doc, live, onChoose, onLocal, onDoc }: {
  providerNotice: AuthProviderInfo | null;
  live: readonly string[] | null;
  authMessage: MessageKey | "" | null;
  doc: DocId | null;
  onChoose: (p: AuthProviderInfo) => void;
  onLocal: () => void;
  onDoc: (doc: DocId | null) => void;
}) {
  useI18n();
  return (
    <main className="onboarding arenaOnboarding gxStage gxStageWelcome">
      <AtomScene />
      <section className="welcomeCard welcomeCardCompact gxWelcome">
        <div className="welcomeTopBar"><LanguagePicker compact /></div>
        <Wordmark />
        <div className="authStack gxAuth">
          <div className="gxProviderList">
            {visibleProviders("primary").map((p, i) => (
              <button key={p.id} type="button" className={`gxProvider gxProvider-${p.id}${i === 0 ? " gxProviderMain" : ""}`} aria-describedby={providerNotice?.id === p.id ? "provider-notice" : undefined}
                onClick={() => onChoose(p)}>
                <ProviderLogo id={p.id} />
                <span>{t("welcome.continueWith", { provider: p.name })}</span>
              </button>
            ))}
          </div>
          <div className="gxProviderMore">
            <div className="gxProviderIcons">
              {visibleProviders("secondary").filter((p) => !live || live.includes(p.id)).map((p) => (
                <button key={p.id} type="button" className={`gxProviderIcon gxProvider-${p.id}`} aria-label={t("welcome.continueWith", { provider: p.name })}
                  aria-describedby={providerNotice?.id === p.id ? "provider-notice" : undefined}
                  onClick={() => onChoose(p)}>
                  <ProviderLogo id={p.id} size={p.id === "x" ? 17 : 20} />
                </button>
              ))}
            </div>
          </div>
          <p id="provider-notice" className="gxProviderNotice" role="status">{providerNotice ? t("welcome.providerSoon", { provider: providerNotice.name }) : authMessage ? t(authMessage) : ""}</p>
          <button type="button" className="gxNoAccount" aria-label={t("welcome.noAccountAria")} onClick={onLocal}>{t("welcome.noAccount")}</button>
        </div>
        <p className="welcomeLegal">
          {t("identity.terms", { terms: "\u0001", privacy: "\u0002" }).split(/(\u0001|\u0002)/).map((part, index) =>
            part === "\u0001" ? <button key={index} type="button" className="inlineLink" onClick={() => onDoc("terms")}>{t("identity.termsLink")}</button>
            : part === "\u0002" ? <button key={index} type="button" className="inlineLink" onClick={() => onDoc("privacy")}>{t("identity.privacyLink")}</button>
            : <span key={index}>{part}</span>)}
        </p>
      </section>
      {doc && <DocSheet doc={doc} onClose={() => onDoc(null)} />}
    </main>
  );
}

export function WelcomeBackScreen({ avatarSrc, playerName, onEnter, onOther }: { avatarSrc: string; playerName: string; onEnter: () => void; onOther: () => void }) {
  useI18n();
  return (
    <main className="onboarding arenaOnboarding gxStage gxStageWelcome">
      <AtomScene />
      <section className="welcomeCard welcomeCardCompact gxWelcome gxBack">
        <div className="welcomeTopBar"><LanguagePicker compact /></div>
        <Wordmark />
        <div className="gxBackWho">
          <img className="gxBackAvatar" src={avatarSrc} alt="" />
          <p className="gxBackHello">{t("back.hello")}</p>
          <p className="gxBackName">{playerName}</p>
        </div>
        <div className="authStack gxAuth">
          <button type="button" className="authButton galacticEntryAction gxBackEnter" onClick={onEnter}><span>{t("back.enter")}</span></button>
          <button type="button" className="gxBackOther" onClick={onOther}>{t("back.other")}</button>
        </div>
      </section>
    </main>
  );
}
