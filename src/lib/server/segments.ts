/** PTN-L split stay: validates the plan segments a partner sends back ({ roomId, checkinAt, checkoutAt } × 2..4). */
import { BffError } from "./bff";

export interface Segment {
  roomId: string;
  checkinAt: string;
  checkoutAt: string;
}

const ROOM_ID = /^[a-z]{3,9}-(\d{3}|pre\d{2})$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

/** undefined = no segments sent; otherwise 2..4 contiguous segments inside the stay. */
export function parseSegments(raw: unknown, stay?: { checkinAt: string; checkoutAt: string }): Segment[] | undefined {
  if (raw === undefined || raw === null) return undefined;
  const bad = () => new BffError(400, "VALIDATION_FAILED", "Phương án ghép phòng không hợp lệ.");
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > 4) throw bad();
  const out: Segment[] = raw.map((x) => {
    const s = (x ?? {}) as Record<string, unknown>;
    const roomId = String(s.roomId ?? "");
    const checkinAt = String(s.checkinAt ?? "");
    const checkoutAt = String(s.checkoutAt ?? "");
    if (!ROOM_ID.test(roomId) || !INSTANT.test(checkinAt) || !INSTANT.test(checkoutAt) || Date.parse(checkoutAt) <= Date.parse(checkinAt)) throw bad();
    return { roomId, checkinAt, checkoutAt };
  });
  for (let i = 1; i < out.length; i++) if (Date.parse(out[i]!.checkinAt) !== Date.parse(out[i - 1]!.checkoutAt)) throw bad();
  if (stay && (Date.parse(out[0]!.checkinAt) !== Date.parse(stay.checkinAt) || Date.parse(out.at(-1)!.checkoutAt) !== Date.parse(stay.checkoutAt))) throw bad();
  return out;
}
