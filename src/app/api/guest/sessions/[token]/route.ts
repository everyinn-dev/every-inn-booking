import { agent, BffError, fail, ok, readJson, TOKEN_RE } from "@/lib/server/bff";
import { errorCookies, guardBooking, partnerActorHeaders, withCookies } from "@/lib/server/partnerAuth";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };
async function tokenOf(ctx: Ctx) {
  const { token } = await ctx.params;
  if (!TOKEN_RE.test(token)) throw new BffError(404, "SESSION_NOT_FOUND", "Phiên đặt phòng không tồn tại.");
  return token;
}

/** GET — current session (ETag passthrough → 304). PTN-L: partner actor headers when logged in. */
export async function GET(req: Request, ctx: Ctx) {
  let requestId = crypto.randomUUID();
  let cookies: string[] = [];
  try {
    const g = await guardBooking(req);
    requestId = g.requestId;
    cookies = g.cookies;
    const r = await agent(g.env, req, "GET", `/internal/v1/web/sessions/${await tokenOf(ctx)}`, undefined, { actor: g.partner ? partnerActorHeaders(g.partner) : null });
    if (r.status === 304) return withCookies(new Response(null, { status: 304, headers: { etag: r.etag ?? "", "Cache-Control": "private, no-store" } }), cookies);
    return withCookies(ok(r.data, requestId, 200, r.etag ? { etag: r.etag } : {}), cookies);
  } catch (err) {
    return withCookies(fail(err, requestId), [...cookies, ...errorCookies(err)]);
  }
}

/**
 * PATCH — guest info (+ promotion code / voucher choice).
 * PTN-L partner: { guestName (required), guestPhone?, instagram?, facebook?, zalo?, note? } — no promo / voucher;
 * the session stays `holding` until "Gửi yêu cầu đặt phòng".
 */
export async function PATCH(req: Request, ctx: Ctx) {
  let requestId = crypto.randomUUID();
  let cookies: string[] = [];
  try {
    const g = await guardBooking(req);
    requestId = g.requestId;
    cookies = g.cookies;
    const b = await readJson(req);
    const guest = (b.guest ?? {}) as Record<string, unknown>;
    const str = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : undefined);
    const token = await tokenOf(ctx);
    if (g.partner) {
      const guestName = str(guest.name, 120);
      if (!guestName) throw new BffError(400, "VALIDATION_FAILED", "Nhập tên khách.");
      const r = await agent(
        g.env,
        req,
        "PATCH",
        `/internal/v1/web/sessions/${token}`,
        { guestName, guestPhone: str(guest.phone, 32), instagram: str(guest.instagram, 120), facebook: str(guest.facebook, 200), zalo: str(guest.zalo, 120), note: str(guest.note, 500) },
        { actor: partnerActorHeaders(g.partner) },
      );
      return withCookies(ok(r.data, requestId), cookies);
    }
    const r = await agent(g.env, req, "PATCH", `/internal/v1/web/sessions/${token}`, {
      guest: { name: str(guest.name, 120) ?? "", phone: str(guest.phone, 32), zalo: str(guest.zalo, 120), instagram: str(guest.instagram, 120), facebook: str(guest.facebook, 200), note: str(guest.note, 500) },
      ...(str(b.promotionCode, 40) ? { promotionCode: str(b.promotionCode, 40) } : {}),
      ...(str(b.voucherId, 80) ? { voucherId: str(b.voucherId, 80) } : {}),
      ...(b.noVoucher === true ? { noVoucher: true } : {}),
    });
    return withCookies(ok(r.data, requestId), cookies);
  } catch (err) {
    return withCookies(fail(err, requestId), [...cookies, ...errorCookies(err)]);
  }
}

/** DELETE — the guest cancels after the confirmation sheet; the room goes back on sale at once. */
export async function DELETE(req: Request, ctx: Ctx) {
  let requestId = crypto.randomUUID();
  let cookies: string[] = [];
  try {
    const g = await guardBooking(req);
    requestId = g.requestId;
    cookies = g.cookies;
    const r = await agent(g.env, req, "DELETE", `/internal/v1/web/sessions/${await tokenOf(ctx)}`, undefined, { actor: g.partner ? partnerActorHeaders(g.partner) : null });
    return withCookies(ok(r.data, requestId), cookies);
  } catch (err) {
    return withCookies(fail(err, requestId), [...cookies, ...errorCookies(err)]);
  }
}
