import { agent, fail, ok } from "@/lib/server/bff";
import { errorCookies, guardBooking, withCookies } from "@/lib/server/partnerAuth";

export const dynamic = "force-dynamic";

/** GET /api/guest/pulse?v= — long-poll (≤ 25 s) on the availability version (InventoryPulse DO). */
export async function GET(req: Request) {
  let requestId = crypto.randomUUID();
  let cookies: string[] = [];
  try {
    const g = await guardBooking(req);
    requestId = g.requestId;
    cookies = g.cookies;
    const v = Math.max(0, Number(new URL(req.url).searchParams.get("v") ?? "0") || 0);
    const r = await agent<{ version: number; changed: boolean }>(g.env, req, "GET", `/internal/v1/web/pulse?v=${v}&timeout=25000`, undefined, { timeoutMs: 30_000 });
    return withCookies(ok(r.data, requestId), cookies);
  } catch (err) {
    return withCookies(fail(err, requestId), [...cookies, ...errorCookies(err)]);
  }
}
