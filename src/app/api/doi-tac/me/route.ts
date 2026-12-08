import { bffEnv, fail, ok, partnerBookingEnabled } from "@/lib/server/bff";
import { clearPartnerCookie, currentPartner, withCookies } from "@/lib/server/partnerAuth";

export const dynamic = "force-dynamic";

/** PTN-L GET /api/doi-tac/me → { partner: { name } } | { partner: null } (a stale cookie is cleared). */
export async function GET(req: Request) {
  const requestId = crypto.randomUUID();
  try {
    if (!(await partnerBookingEnabled())) return ok({ partner: null }, requestId);
    const cur = await currentPartner(await bffEnv(), req);
    const res = ok({ partner: cur.partner ? { name: cur.partner.name } : null }, requestId);
    return cur.clear ? withCookies(res, [clearPartnerCookie()]) : res;
  } catch (err) {
    return fail(err, requestId);
  }
}
