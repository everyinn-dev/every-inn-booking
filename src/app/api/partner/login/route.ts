import { BffError, bffEnv, partnerBookingEnabled, rateLimit, readJson, strictSameOrigin } from "@/lib/server/bff";
import { toVnLocalPhone } from "@/lib/phone";
import { assertionCookie, fetchMe, LOGIN_FAILED_MESSAGE, loginPartner, partnerCookie, partnerFail, partnerOk } from "@/lib/server/channels/partner";

export const dynamic = "force-dynamic";

/**
 * PTN-P POST /api/partner/login { phone, password } — Admin login, partner role only (one generic error for every
 * failure), 5/min/IP. Sets `ei_partner` (Admin JWT, 24 h absolute) + `ei_partner_as` (assertion, 120 s).
 */
export async function POST(req: Request) {
  const requestId = crypto.randomUUID();
  try {
    if (!(await partnerBookingEnabled())) throw new BffError(404, "NOT_FOUND", "Không tìm thấy.");
    if (!strictSameOrigin(req)) throw new BffError(403, "FORBIDDEN", "Yêu cầu không hợp lệ.");
    const env = await bffEnv();
    await rateLimit(env, req, "PARTNER_AUTH_RL");
    const b = await readJson(req, 2048);
    const rawLogin = typeof b.phone === "string" ? b.phone.trim().slice(0, 64) : "";
    // "+84 906 …", "0906.314.109" → "0906314109" (Admin stores staff phones in the local form)
    const login = toVnLocalPhone(rawLogin) ?? rawLogin;
    const password = typeof b.password === "string" ? b.password.slice(0, 256) : "";
    if (!login || !password) throw new BffError(400, "VALIDATION_FAILED", "Nhập số điện thoại và mật khẩu.");
    const { jwt } = await loginPartner(env, login, password);
    const me = await fetchMe(env, jwt);
    if (me.kind === "revoked") throw new BffError(401, "PARTNER_LOGIN_FAILED", LOGIN_FAILED_MESSAGE);
    if (me.kind === "down") throw new BffError(503, "PARTNER_UNAVAILABLE", "Hệ thống đang bận, bạn thử lại sau ít phút nhé.");
    const cookies = [partnerCookie(jwt), assertionCookie(me.assertion, me.assertionExp - Math.floor(Date.now() / 1000))];
    return partnerOk({ requestId, cookies }, { partner: { name: me.partner.name, sessionExpiresAt: me.partner.sessionExpiresAt } });
  } catch (err) {
    return partnerFail(err, requestId);
  }
}
