import { BffError, bffEnv, strictSameOrigin } from "@/lib/server/bff";
import { clearPartnerCookies, logoutAtAdmin, partnerFail, partnerOk, readPartnerJwt } from "@/lib/server/channels/partner";

export const dynamic = "force-dynamic";

/** PTN-P POST /api/partner/logout — Admin bumps the session epoch (every token of the account dies), cookies cleared. */
export async function POST(req: Request) {
  const requestId = crypto.randomUUID();
  try {
    if (!strictSameOrigin(req)) throw new BffError(403, "FORBIDDEN", "Yêu cầu không hợp lệ.");
    const jwt = readPartnerJwt(req.headers.get("cookie"));
    if (jwt) await logoutAtAdmin(await bffEnv(), jwt);
    return partnerOk({ requestId, cookies: clearPartnerCookies() }, { loggedOut: true });
  } catch (err) {
    return partnerFail(err, requestId);
  }
}
