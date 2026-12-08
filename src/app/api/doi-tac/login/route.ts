import { BffError, bffEnv, fail, ok, partnerBookingEnabled, rateLimit, readJson, sameOrigin } from "@/lib/server/bff";
import { loginPartner, partnerCookie, withCookies } from "@/lib/server/partnerAuth";

export const dynamic = "force-dynamic";

/**
 * PTN-L POST /api/doi-tac/login { phone, password } → { partner: { name } } + HttpOnly cookie `ei_partner`.
 * Same-origin only, PARTNER_AUTH_RL 5/min per IP. Only a partner account gets a session; everything else is the same
 * generic 401 (the role is never revealed). Admin 403 (portal closed) → 403 "Cổng đối tác chưa mở".
 */
export async function POST(req: Request) {
  const requestId = crypto.randomUUID();
  try {
    if (!(await partnerBookingEnabled())) throw new BffError(503, "FEATURE_DISABLED", "Cổng đối tác chưa mở");
    if (!sameOrigin(req)) throw new BffError(403, "FORBIDDEN", "Yêu cầu không hợp lệ.");
    const env = await bffEnv();
    await rateLimit(env, req, "PARTNER_AUTH_RL");
    const b = await readJson(req, 2048);
    const phone = typeof b.phone === "string" ? b.phone.trim().slice(0, 40) : "";
    const password = typeof b.password === "string" ? b.password.slice(0, 200) : "";
    if (!phone || !password) throw new BffError(400, "VALIDATION_FAILED", "Nhập số điện thoại và mật khẩu.");
    const r = await loginPartner(env, phone, password);
    return withCookies(ok({ partner: { name: r.name } }, requestId), [partnerCookie(r.jwt)]);
  } catch (err) {
    return fail(err, requestId);
  }
}
