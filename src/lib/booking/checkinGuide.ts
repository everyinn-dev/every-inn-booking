/**
 * CI-2 — pure helpers of the guest check-in guide (/nhan-phong/<key>, /checkin). Alias-free so node tests import it.
 * Business time is UTC+7; slots are 30 minutes.
 */
import type { CheckinGuidePage, CheckinRequestKind, CheckinRequestStatus } from "../../shared/booking-kit/types";

const VN = 7 * 3_600_000;
const SLOT = 30 * 60_000;

/** "1 giờ 20 phút" / "5 phút" / "dưới 1 phút" */
export function durationText(ms: number): string {
  if (ms < 60_000) return "dưới 1 phút";
  const totalMin = Math.floor(ms / 60_000);
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  const out: string[] = [];
  if (d) out.push(`${d} ngày`);
  if (h) out.push(`${h} giờ`);
  if (m && !d) out.push(`${m} phút`);
  return out.join(" ") || "dưới 1 phút";
}

/** The next hidden code to appear, or null when both are visible / missing. */
export function nextReveal(page: Pick<CheckinGuidePage, "codes">, nowMs: number): { part: "gate" | "room"; atMs: number } | null {
  const c: Array<{ part: "gate" | "room"; atMs: number }> = [];
  for (const part of ["gate", "room"] as const) {
    const v = page.codes[part];
    if (!v.visible && !v.missing) {
      const at = Date.parse(v.visibleFrom);
      if (Number.isFinite(at) && at > nowMs - 60_000) c.push({ part, atMs: at });
    }
  }
  c.sort((a, b) => a.atMs - b.atMs);
  return c[0] ?? null;
}

/** "Mã cổng hiện sau 1 giờ 20 phút" */
export function countdownText(page: Pick<CheckinGuidePage, "codes">, nowMs: number): string | null {
  const n = nextReveal(page, nowMs);
  if (!n) return null;
  const label = n.part === "gate" ? "Mã cổng" : "Mã phòng";
  return n.atMs <= nowMs ? `${label} sắp hiện, bạn tải lại trang nhé` : `${label} hiện sau ${durationText(n.atMs - nowMs)}`;
}

/**
 * 30-minute arrival slots for the "đến sớm" sheet: from the next slot after now (VN) up to the check-in time (exclusive),
 * at most 48 slots. Each { iso, label: "13:30 T5, 10/12" }.
 */
export function arrivalSlots(nowMs: number, checkinMs: number, max = 48): Array<{ iso: string; label: string }> {
  const out: Array<{ iso: string; label: string }> = [];
  let t = Math.ceil((nowMs + 60_000) / SLOT) * SLOT;
  while (t < checkinMs && out.length < max) {
    out.push({ iso: new Date(t).toISOString(), label: slotLabel(t) });
    t += SLOT;
  }
  return out;
}

const WEEKDAY = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
function slotLabel(ms: number): string {
  const d = new Date(ms + VN);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())} ${WEEKDAY[d.getUTCDay()]}, ${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}`;
}

/** The message copied before opening Zalo / Instagram. */
export function requestMessage(kind: CheckinRequestKind, b: { code: string; roomNumber: string }, arriveIso: string | null, note: string): string {
  const when = arriveIso ? ` lúc ${slotLabel(Date.parse(arriveIso))}` : "";
  const what = kind === "early_checkin" ? `muốn check-in sớm${when}` : `đến sớm${when} và muốn gửi đồ trước`;
  return `Chào Home, mình là khách đơn ${b.code} phòng ${b.roomNumber}, mình ${what}.${note.trim() ? ` ${note.trim()}` : ""} Home kiểm tra giúp mình nhé!`;
}

export function requestStatusText(status: CheckinRequestStatus): string {
  switch (status) {
    case "open":
      return "Đã gửi, đang chờ Home kiểm tra lịch phòng";
    case "gate_opened":
      return "Home đã mở mã cổng cho bạn";
    case "all_opened":
      return "Home đã mở cả mã cổng và mã phòng";
    case "declined":
      return "Home sẽ nhắn bạn để sắp xếp giờ khác";
  }
}

/** Ensure gate / room keypad passcodes end with `#` for display and copy (never double `##`). */
export function formatDoorCode(code: string): string {
  const trimmed = code.trim();
  if (!trimmed) return "";
  return trimmed.endsWith("#") ? trimmed : `${trimmed}#`;
}

export const REQUEST_KIND_LABEL: Record<CheckinRequestKind, string> = {
  early_checkin: "Check-in sớm",
  luggage: "Đến sớm gửi đồ",
};
