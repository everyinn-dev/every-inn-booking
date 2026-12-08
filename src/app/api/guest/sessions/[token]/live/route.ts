import { agent, BffError, fail, ok, TOKEN_RE } from "@/lib/server/bff";
import { errorCookies, guardBooking, partnerActorHeaders, withCookies } from "@/lib/server/partnerAuth";

export const dynamic = "force-dynamic";

/** GET ?v= — long-poll (≤ 25 s) through the session's Durable Object: 200 when it changed, 304 otherwise. */
export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  let requestId = crypto.randomUUID();
  let cookies: string[] = [];
  try {
    const g = await guardBooking(req);
    requestId = g.requestId;
    cookies = g.cookies;
    const actor = g.partner ? partnerActorHeaders(g.partner) : null;
    const { token } = await ctx.params;
    if (!TOKEN_RE.test(token)) throw new BffError(404, "SESSION_NOT_FOUND", "Phiên đặt phòng không tồn tại.");
    const v = Math.max(0, Number(new URL(req.url).searchParams.get("v") ?? "0") || 0);
    const r = await agent(g.env, req, "GET", `/internal/v1/web/sessions/${token}/live?v=${v}&timeout=25000`, undefined, { timeoutMs: 30_000, actor });
    if (r.status === 304) return withCookies(new Response(null, { status: 304, headers: { "Cache-Control": "private, no-store" } }), cookies);
    return withCookies(ok(r.data, requestId), cookies);
  } catch (err) {
    return withCookies(fail(err, requestId), [...cookies, ...errorCookies(err)]);
  }
}
