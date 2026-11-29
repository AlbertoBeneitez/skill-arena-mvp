"use client";
/**
 * v238 · «Enviar comentario»: a short text to the team, with where the player was (screen, game, app version,
 * platform). Only the owner reads it, in the internal panel. Sent only when the player presses «Enviar».
 */
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { APP_VERSION } from "@/lib/productIdentity";
import { currentPlatform } from "@/lib/platform";

const MAX = 1000;
export type FeedbackContext = { screen: string; gameId: string | null };

export default function FeedbackSheet({ context, onClose }: { context: FeedbackContext; onClose(): void }) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "limit" | "error">("idle");
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    area.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  async function send() {
    if (text.trim().length < 3 || state === "sending") return;
    setState("sending");
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text.trim(), screen: context.screen, gameId: context.gameId, platform: currentPlatform(), appVersion: APP_VERSION }),
      });
      setState(response.ok ? "sent" : response.status === 429 ? "limit" : "error");
    } catch {
      setState("error");
    }
  }
  return (
    <div className="confirmScrim" role="presentation" onClick={onClose}>
      <div className="confirmCard feedbackCard" role="dialog" aria-modal="true" aria-labelledby="feedback-title" onClick={(event) => event.stopPropagation()}>
        <h2 id="feedback-title">{t("feedback.title")}</h2>
        {state === "sent" ? (
          <>
            <p role="status">{t("feedback.thanks")}</p>
            <div className="confirmActions">
              <button type="button" className="primary" onClick={onClose}>{t("common.close")}</button>
            </div>
          </>
        ) : (
          <>
            <label className="feedbackLabel" htmlFor="feedback-text">{t("feedback.label")}</label>
            <textarea id="feedback-text" ref={area} className="feedbackText" rows={5} maxLength={MAX} value={text}
              onChange={(event) => { setText(event.target.value); if (state !== "sending") setState("idle"); }} />
            <p className="feedbackMeta">
              <span>{t("feedback.privacy")}</span>
              <span aria-hidden="true">{text.length}/{MAX}</span>
            </p>
            {(state === "error" || state === "limit") && <p className="feedbackError" role="alert">{t(state === "limit" ? "feedback.limit" : "feedback.error")}</p>}
            <div className="confirmActions">
              <button type="button" onClick={onClose}>{t("common.cancel")}</button>
              <button type="button" className="primary" disabled={text.trim().length < 3 || state === "sending"} onClick={() => void send()}>
                {t(state === "sending" ? "feedback.sending" : "feedback.send")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
