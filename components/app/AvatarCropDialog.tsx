"use client";
import { useEffect, useRef, useState } from "react";
import { t, useI18n } from "@/lib/i18n";

/**
 * v234 · The photo crop of the avatar setup, taken out of DemoApp (owner, 29-nov-2026: «resuelve el problema 2»).
 * Owns the zoom, the drag and the preview canvas; `onApply` receives the 256 × 256 JPEG data URL.
 */
export default function AvatarCropDialog({ source, onCancel, onApply }: { source: string; onCancel: () => void; onApply: (dataUrl: string) => void }) {
  useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (canvasRef.current) drawCrop(canvasRef.current, source, zoom, offset.x, offset.y);
  }, [source, zoom, offset]);

  function move(clientX: number, clientY: number) {
    const drag = dragRef.current;
    if (!drag) return;
    setOffset({ x: clamp(drag.ox + (clientX - drag.x) / 110, -1, 1), y: clamp(drag.oy + (clientY - drag.y) / 110, -1, 1) });
  }

  return (
    <div className="avatarCropOverlay" role="dialog" aria-modal="true" aria-label={t("identity.cropAria")}>
      <div className="avatarCropCard">
        <div className="cropTitle">
          <strong>{t("identity.cropTitle")}</strong>
        </div>
        <div
          className="avatarCropViewport"
          onPointerDown={(event) => {
            dragRef.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => move(event.clientX, event.clientY)}
          onPointerUp={(event) => {
            dragRef.current = null;
            if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
          }}
          onPointerCancel={() => { dragRef.current = null; }}
        >
          <canvas ref={canvasRef} width={240} height={240} />
          <div className="cropCircleGuide" />
        </div>
        <label className="cropZoom">
          <span>{t("identity.zoom")}</span>
          <input type="range" min="1" max="2.4" step="0.05" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} />
        </label>
        <div className="cropActions">
          <button type="button" onClick={onCancel}>{t("common.cancel").toUpperCase()}</button>
          <button type="button" className="primary" onClick={() => void cropAvatarSource(source, zoom, offset.x, offset.y).then(onApply)}>{t("identity.usePhoto")}</button>
        </div>
      </div>
    </div>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function drawCrop(canvas: HTMLCanvasElement, source: string, zoom: number, offsetX: number, offsetY: number) {
  const image = new Image();
  image.onload = () => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const size = canvas.width;
    const scale = Math.max(size / image.width, size / image.height) * zoom;
    const width = image.width * scale;
    const height = image.height * scale;
    const maxX = Math.max(0, (width - size) / 2);
    const maxY = Math.max(0, (height - size) / 2);
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "#dce6f4";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(image, (size - width) / 2 + offsetX * maxX, (size - height) / 2 + offsetY * maxY, width, height);
  };
  image.src = source;
}

function cropAvatarSource(source: string, zoom: number, offsetX: number, offsetY: number) {
  return new Promise<string>((resolve) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (!ctx) { resolve(source); return; }
      const scale = Math.max(256 / image.width, 256 / image.height) * zoom;
      const width = image.width * scale;
      const height = image.height * scale;
      const maxX = Math.max(0, (width - 256) / 2);
      const maxY = Math.max(0, (height - 256) / 2);
      ctx.fillStyle = "#dce6f4";
      ctx.fillRect(0, 0, 256, 256);
      ctx.drawImage(image, (256 - width) / 2 + offsetX * maxX, (256 - height) / 2 + offsetY * maxY, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.88));
    };
    image.onerror = () => resolve(source);
    image.src = source;
  });
}
