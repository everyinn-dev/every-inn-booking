/**
 * CI-2 — the guest's early check-in / luggage request (thin check; agent-core re-validates everything).
 */
import { BffError } from "./bff";

export type CheckinRequestKind = "early_checkin" | "luggage";
export interface CheckinRequestBody {
  kind: CheckinRequestKind;
  arriveAt?: string;
  note?: string;
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

export function parseCheckinRequest(b: Record<string, unknown>): CheckinRequestBody {
  if (b.kind !== "early_checkin" && b.kind !== "luggage") throw new BffError(400, "VALIDATION_FAILED", "Loại yêu cầu không hợp lệ.", { field: "kind" });
  const out: CheckinRequestBody = { kind: b.kind };
  if (b.arriveAt !== undefined && b.arriveAt !== null && b.arriveAt !== "") {
    if (typeof b.arriveAt !== "string" || !ISO_RE.test(b.arriveAt) || !Number.isFinite(Date.parse(b.arriveAt))) throw new BffError(400, "VALIDATION_FAILED", "Giờ đến không hợp lệ.", { field: "arriveAt" });
    out.arriveAt = new Date(Date.parse(b.arriveAt)).toISOString();
  }
  if (b.note !== undefined && b.note !== null) {
    if (typeof b.note !== "string") throw new BffError(400, "VALIDATION_FAILED", "Ghi chú không hợp lệ.", { field: "note" });
    const note = b.note.trim();
    if (note.length > 200) throw new BffError(400, "VALIDATION_FAILED", "Ghi chú tối đa 200 ký tự.", { field: "note" });
    if (note) out.note = note;
  }
  return out;
}
