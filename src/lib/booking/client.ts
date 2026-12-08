"use client";
/** Browser-side helpers for the guest booking flow (LSB-4). */
import { ROOMS } from "@/data/rooms";
import { errorText } from "@/shared/booking-kit/format";
import { PREMIER_ROOMS } from "@/data/premierRooms";

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: { code: string; message: string; details?: Record<string, unknown> };
}

export async function api<T>(method: string, url: string, body?: unknown, headers?: Record<string, string>): Promise<ApiResult<T>> {
  try {
    const h = { ...(body === undefined ? {} : { "content-type": "application/json" }), ...(headers ?? {}) };
    const res = await fetch(url, { method, headers: Object.keys(h).length ? h : undefined, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" });
    const json = (await res.json().catch(() => null)) as { ok?: boolean; data?: T; error?: { code: string; message: string; details?: Record<string, unknown> } } | null;
    if (res.ok && json?.ok) return { ok: true, status: res.status, data: json.data };
    const e = json?.error ?? { code: `HTTP_${res.status}`, message: "Có lỗi xảy ra, bạn thử lại nhé." };
    return { ok: false, status: res.status, error: { ...e, message: errorText(e.code, e.message) } };
  } catch {
    return { ok: false, status: 0, error: { code: "NETWORK", message: "Mất kết nối mạng, bạn kiểm tra lại rồi thử lại nhé." } };
  }
}

/** Landing photos / room facts by room number (Core room ids are haven-101…, landing ids signature-102…). */
export function roomMedia(roomNumber: string) {
  const r = ROOMS.find((x) => x.roomNumber === roomNumber);
  if (r) return { image: r.images.thumbnail, gallery: r.images.gallery, bed: r.bedType, area: r.area, slug: r.id, shortDesc: r.shortDesc };
  // MP-4c: Premier studios (S00–S03) — only ever returned by Core / the BFF while BRANCH2_ENABLED is on
  const p = PREMIER_ROOMS.find((x) => x.roomNumber === roomNumber);
  if (p) return { image: p.photos[0]?.sm ?? "", gallery: p.photos.map((x) => x.lg), bed: "", area: p.area, slug: null, shortDesc: p.shortDesc };
  return { image: "", gallery: [], bed: "", area: null, slug: null, shortDesc: "" };
}

export const newNonce = () => (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9]/g, "").slice(0, 24);

/** The hold this browser is working on (one live hold per guest; shared between tabs). */
const KEY = "ei.activeHold";
export interface ActiveHold {
  token: string;
  roomLabel: string;
  expiresAt: string;
}
export function readActiveHold(): ActiveHold | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as ActiveHold | null;
    return v && Date.parse(v.expiresAt) > Date.now() ? v : null;
  } catch {
    return null;
  }
}
export function writeActiveHold(v: ActiveHold | null) {
  try {
    if (v) localStorage.setItem(KEY, JSON.stringify(v));
    else localStorage.removeItem(KEY);
    new BroadcastChannel("ei-booking").postMessage({ type: "hold", value: v });
  } catch {
    /* private mode */
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * img.vietqr.io SVG → PNG via <canvas>. The SVG's embedded `<image href="data:image/png;base64,…">` is only the white
 * frame — the QR modules are SVG <path>/<rect> drawn on top — so the WHOLE SVG must be rendered; never fall back to
 * the embedded PNG (it downloads a frame without a QR). Canvas failure → null → the caller asks the guest to
 * long-press the image instead.
 */
async function svgTextToPngBlob(svgText: string): Promise<Blob | null> {
  if (typeof Image !== "undefined" && typeof document !== "undefined") {
    try {
      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
      const png = await new Promise<Blob | null>((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const w = (img.naturalWidth || 540) * 2;
            const h = (img.naturalHeight || 640) * 2;
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            if (!ctx) return resolve(null);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            canvas.toBlob((b) => resolve(b), "image/png");
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = dataUrl;
      });
      if (png) return png;
    } catch {
      /* canvas unavailable / tainted → null */
    }
  }
  return null;
}

/** Fetch the img.vietqr.io QR (CORS-enabled .svg) and render it to a PNG blob; null when that is not possible. */
export async function prepareQrPng(url: string): Promise<Blob | null> {
  try {
    const fetchUrl = url.includes("img.vietqr.io/") ? url.replace(/\.(png|jpg|jpeg)(?=\?|$)/i, ".svg") : url;
    const res = await fetch(fetchUrl, { mode: "cors", credentials: "omit" });
    if (!res.ok) return null;
    const ct = (res.headers.get("content-type") ?? "").toLowerCase();
    if (ct.includes("svg")) return await svgTextToPngBlob(await res.text());
    const b = await res.blob();
    return b.type === "image/png" ? b : new Blob([b], { type: "image/png" });
  } catch {
    return null;
  }
}

/** Phones/tablets: the share sheet is the only way a web page can put an image into Photos (iOS "Lưu hình ảnh"). */
export function prefersShareSheet(): boolean {
  if (typeof navigator === "undefined") return false;
  const touch = (navigator.maxTouchPoints ?? 0) > 0;
  return touch && /iPhone|iPad|iPod|Android|Macintosh/i.test(navigator.userAgent);
}

export type QrSaveResult = "shared" | "downloaded" | "cancelled" | "failed";

/**
 * Save a ready PNG: on a phone, open the share sheet (→ "Lưu hình ảnh" puts it in Photos, so the bank app's
 * "Quét QR → chọn ảnh" finds it); elsewhere, a normal download. Call it straight from the tap handler with an
 * already-prepared blob — iOS only opens the share sheet while the tap is still "fresh".
 */
export async function saveQrPng(png: Blob, filename: string): Promise<QrSaveResult> {
  try {
    if (prefersShareSheet() && typeof File !== "undefined" && typeof navigator.share === "function") {
      const file = new File([png], filename, { type: "image/png" });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return "shared";
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") return "cancelled";
          // NotAllowedError (tap no longer fresh) / unsupported → fall through to a download
        }
      }
    }
    const objectUrl = URL.createObjectURL(png);
    try {
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = filename;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return "downloaded";
    } finally {
      setTimeout(() => URL.revokeObjectURL(objectUrl), 15_000);
    }
  } catch {
    return "failed";
  }
}

/** Back-compat helper: prepare + save in one go (desktop; on phones prefer prepareQrPng ahead of the tap). */
export async function downloadQrImage(url: string, filename: string): Promise<boolean> {
  const png = await prepareQrPng(url);
  if (!png) return false;
  const r = await saveQrPng(png, filename);
  return r === "shared" || r === "downloaded" || r === "cancelled";
}
