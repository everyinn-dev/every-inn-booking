import { agent, BffError, branch2Enabled, clientIp, fail, ok, rateLimit, readJson } from "@/lib/server/bff";
import { isBranch2Room } from "@/lib/server/branches";
import { criteriaStay, parseCriteria } from "@/lib/server/criteria";
import { errorCookies, guardBooking, isPartnerPhone, partnerActorHeaders, withCookies } from "@/lib/server/partnerAuth";
import { parseSegments } from "@/lib/server/segments";
import { storefront } from "@/lib/server/storefront";

export const dynamic = "force-dynamic";

/**
 * POST /api/guest/sessions — "Giữ phòng 10 phút": the server re-derives the stay from the criteria.
 * PTN-L: no partner cookie + the phone is a partner login → 401 PARTNER_AUTH_REQUIRED (the modal asks the password)
 * unless `asGuest: true` ("Không phải tôi — tiếp tục như khách"). With a partner cookie → a partner session in
 * agent-core (actor headers; the hold phone is the partner's own), optionally a split stay (`segments`).
 */
export async function POST(req: Request) {
  let requestId = crypto.randomUUID();
  let cookies: string[] = [];
  try {
    const g = await guardBooking(req, "HOLD_RL");
    requestId = g.requestId;
    cookies = g.cookies;
    const body = await readJson(req);
    const c = parseCriteria(body);
    const sf = (await storefront(g.env)).value;
    const stay = criteriaStay(c, sf, { early: Number(body.early ?? 0), late: Number(body.late ?? 0) });
    const segments = g.partner ? parseSegments(body.segments, stay) : undefined;
    const roomId = segments ? segments[0]!.roomId : String(body.roomId ?? "");
    if (!/^[a-z]{3,9}-(\d{3}|pre\d{2})$/.test(roomId)) throw new BffError(400, "VALIDATION_FAILED", "Chọn phòng.");
    // MP-4: a Premier (2nd branch) room can only be held once BRANCH2_ENABLED is on
    if (isBranch2Room({ id: roomId }) && !(await branch2Enabled())) throw new BffError(400, "VALIDATION_FAILED", "Chọn phòng.");
    const nonce = String(body.clientNonce ?? "");
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(nonce)) throw new BffError(400, "VALIDATION_FAILED", "Yêu cầu không hợp lệ.");
    const forceSwitch = Boolean(body.forceSwitch);
    let phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 32) : null;
    if (g.partner) {
      phone = g.partner.phone;
    } else if (g.partnerOn && phone && body.asGuest !== true) {
      // is this a partner's phone? (rate-limited per IP + phone; fails closed to the guest flow)
      await rateLimit(g.env, req, "PARTNER_AUTH_RL", `pc:${clientIp(req)}:${phone.replace(/\D/g, "").slice(-9)}`);
      if (await isPartnerPhone(g.env, phone)) throw new BffError(401, "PARTNER_AUTH_REQUIRED", "Số này cần xác nhận mật khẩu đối tác.");
    }
    const r = await agent(
      g.env,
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
        ...(phone ? { phone } : {}),
        ...(forceSwitch ? { forceSwitch: true } : {}),
        ...(segments ? { segments } : {}),
      },
      { actor: g.partner ? partnerActorHeaders(g.partner) : null },
    );
    return withCookies(ok(r.data, requestId, r.status), cookies);
  } catch (err) {
    return withCookies(fail(err, requestId), [...cookies, ...errorCookies(err)]);
  }
}
