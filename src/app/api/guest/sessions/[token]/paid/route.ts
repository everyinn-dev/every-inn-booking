import { agent, BffError, fail, ok, readJson, TOKEN_RE } from "@/lib/server/bff";
import { errorCookies, guardBooking, partnerActorHeaders, withCookies } from "@/lib/server/partnerAuth";

export const dynamic = "force-dynamic";

/** POST — "Tôi đã chuyển khoản": the quản lí gets a ping card; 5/min per session. */
export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  let requestId = crypto.randomUUID();
  let cookies: string[] = [];
  try {
    const { token } = await ctx.params;
    if (!TOKEN_RE.test(token)) throw new BffError(404, "SESSION_NOT_FOUND", "Phiên đặt phòng không tồn tại.");
    const g = await guardBooking(req, "PAID_RL", `paid:${token.slice(0, 16)}`);
    requestId = g.requestId;
    cookies = g.cookies;
    const actor = g.partner ? partnerActorHeaders(g.partner) : null;
    const b = await readJson(req, 1024).catch(() => ({}) as Record<string, unknown>);
    const r = await agent(g.env, req, "POST", `/internal/v1/web/sessions/${token}/paid`, { ...(typeof b.note === "string" ? { note: b.note.slice(0, 200) } : {}) }, { actor });
    return withCookies(ok(r.data, requestId), cookies);
  } catch (err) {
    return withCookies(fail(err, requestId), [...cookies, ...errorCookies(err)]);
  }
}
