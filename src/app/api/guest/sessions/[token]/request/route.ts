import { agent, fail, ok } from "@/lib/server/bff";
import { errorCookies, guardBooking, partnerActorHeaders, requirePartner, withCookies } from "@/lib/server/partnerAuth";
import { sessionToken } from "@/lib/server/partnerRequest";

export const dynamic = "force-dynamic";

/** PTN-L GET — the partner request behind this session (status, hold, booking codes). Partner only. */
export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  let requestId = crypto.randomUUID();
  let cookies: string[] = [];
  try {
    const g = await guardBooking(req);
    requestId = g.requestId;
    cookies = g.cookies;
    const partner = requirePartner(g);
    const r = await agent(g.env, req, "GET", `/internal/v1/web/sessions/${await sessionToken(ctx)}/request`, undefined, { actor: partnerActorHeaders(partner) });
    return withCookies(ok(r.data, requestId), cookies);
  } catch (err) {
    return withCookies(fail(err, requestId), [...cookies, ...errorCookies(err)]);
  }
}
