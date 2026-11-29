"use client";
import { useLayoutEffect, useRef, type RefObject } from "react";
import { t, useI18n } from "@/lib/i18n";
import UiIcon from "../UiIcon";

/** v170: the tiles are 9:16, cut from the square portraits; horizontal focus (%) where the face is off-centre. */
const AVATAR_TILE_FOCUS: Record<number, number> = { 0: 42, 7: 72 };

/**
 * v234 · The «Elige avatar» sheet, taken out of DemoApp (owner, 29-nov-2026). Focus goes to the chosen portrait when it
 * opens and back to `triggerRef` when it closes; Escape closes it.
 */
export default function AvatarPicker({ avatars, current, triggerRef, onPick, onClose }: {
  avatars: readonly string[];
  current: string;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onPick: (index: number) => void;
  onClose: () => void;
}) {
  useI18n();
  const menuRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const menu = menuRef.current;
    (menu?.querySelector<HTMLButtonElement>("button[aria-pressed='true']") ?? menu?.querySelector<HTMLButtonElement>("button"))?.focus({ preventScroll: true });
    const trigger = triggerRef.current;
    return () => trigger?.focus({ preventScroll: true });
  }, [triggerRef]);
  return (
    <div id="avatar-menu" ref={menuRef} className="avatarMenu gxAvatarSheet" role="dialog" aria-modal="true" aria-labelledby="avatar-menu-title"
      onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
      <header className="gxSheetHead">
        <h2 id="avatar-menu-title">{t("identity.avatarMenu")}</h2>
        <button type="button" className="gxIconBtn" aria-label={t("identity.closeAvatars")} onClick={onClose}><UiIcon name="close" /></button>
      </header>
      <div className="avatarMenuGrid gxAvatarGrid" role="group" aria-label={t("identity.availableAvatars")}>
        {avatars.map((src, index) => {
          const chosen = src === current;
          return (
            <button key={src} type="button" className={chosen ? "current" : undefined} aria-pressed={chosen} aria-label={t("identity.avatarN", { n: index + 1 })} onClick={() => onPick(index)}>
              <img src={src} alt="" width={512} height={512} decoding="async" style={{ objectPosition: `${AVATAR_TILE_FOCUS[index] ?? 50}% 0` }} />
              {chosen && <span className="gxAvatarTileCheck" aria-hidden="true"><UiIcon name="check" size={16} /></span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
