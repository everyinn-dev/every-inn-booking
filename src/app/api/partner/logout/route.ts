import { BffError, bffEnv, partnerBookingEnabled, strictSameOrigin } from "@/lib/server/bff";
import { clearPartnerCookies, logoutAtAdmin, partnerFail, partnerOk, readPartnerJwt } from "@/lib/server/channels/partner";

export const dynamic = "force-dynamic";

/** PTN-P POST /api/partner/logout — Admin bumps the session epoch (every token of the account dies), cookies cleared.
 * While PARTNER_BOOKING_ENABLED is off only the cookies are cleared. */
export async function POST(req: Request) {
  const requestId = crypto.randomUUID();
  try {
    if (!strictSameOrigin(req)) throw new BffError(403, "FORBIDDEN", "Yêu cầu không hợp lệ.");
    // channel off: only clear this browser's cookies (no call to Admin — the partner portal is closed there too)
    const jwt = readPartnerJwt(req.headers.get("cookie"));
    if (jwt && (await partnerBookingEnabled())) await logoutAtAdmin(await bffEnv(), jwt);
    return partnerOk({ requestId, cookies: clearPartnerCookies() }, { loggedOut: true });
  } catch (err) {
    return partnerFail(err, requestId);
  }
}
