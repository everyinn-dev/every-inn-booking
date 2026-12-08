import { BffError, fail, ok, sameOrigin } from "@/lib/server/bff";
import { clearPartnerCookie, withCookies } from "@/lib/server/partnerAuth";

export const dynamic = "force-dynamic";

/** PTN-L POST /api/doi-tac/logout — clears `ei_partner` (the Admin session simply expires). */
export async function POST(req: Request) {
  const requestId = crypto.randomUUID();
  try {
    if (!sameOrigin(req)) throw new BffError(403, "FORBIDDEN", "Yêu cầu không hợp lệ.");
    return withCookies(ok({ partner: null }, requestId), [clearPartnerCookie()]);
  } catch (err) {
    return fail(err, requestId);
  }
}
