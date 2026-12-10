import { agent, BffError, branch2Enabled, readJson } from "@/lib/server/bff";
import { isBranch2Room } from "@/lib/server/branches";
import { partnerOk, partnerRoute } from "@/lib/server/channels/partner";
import { criteriaStay, parseCriteria } from "@/lib/server/criteria";
import { parseSegments } from "@/lib/server/segments";
import { storefront } from "@/lib/server/storefront";

export const dynamic = "force-dynamic";

/**
 * PTN-P POST /api/partner/sessions — "Giữ phòng 10 phút" for a partner: no phone step (the partner IS the actor),
 * optional split stay (`segments`, 2–4). agent-core: ≤ 5 live sessions per partner (429 PARTNER_SESSION_LIMIT).
 */
export async function POST(req: Request) {
  return partnerRoute(req, { limiter: "HOLD_RL", key: (p) => `partner:${p.id}` }, async (ctx, r) => {
    const body = await readJson(r);
    const c = parseCriteria(body);
    const sf = (await storefront(ctx.env)).value;
    const stay = criteriaStay(c, sf, { early: Number(body.early ?? 0), late: Number(body.late ?? 0) });
    const segments = parseSegments(body.segments, stay);
    const roomId = segments ? segments[0]!.roomId : String(body.roomId ?? "");
    if (!/^[a-z]{3,9}-(\d{3}|pre\d{2})$/.test(roomId)) throw new BffError(400, "VALIDATION_FAILED", "Chọn phòng.");
    const branch2On = await branch2Enabled();
    if (!branch2On && (isBranch2Room({ id: roomId }) || segments?.some((s) => isBranch2Room({ id: s.roomId })))) throw new BffError(400, "VALIDATION_FAILED", "Chọn phòng.");
    const nonce = String(body.clientNonce ?? "");
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(nonce)) throw new BffError(400, "VALIDATION_FAILED", "Yêu cầu không hợp lệ.");
    const res = await agent(
      ctx.env,
      req,
      "POST",
      "/internal/v1/web/sessions",
      {
        roomId,
        bookingType: stay.bookingType,
        checkinAt: stay.checkinAt,
        checkoutAt: stay.checkoutAt,
        earlyCheckinHours: stay.earlyCheckinHours,
        lateCheckoutHours: stay.lateCheckoutHours,
        numGuests: c.guests,
        ...(stay.shift ? { shift: stay.shift } : {}),
        clientNonce: nonce,
        ...(segments ? { segments } : {}),
      },
      { actor: ctx.actor },
    );
    return partnerOk(ctx, res.data, res.status);
  });
}
