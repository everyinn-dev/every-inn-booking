import { agent, BffError, bffEnv, fail, ok, rateLimit } from "@/lib/server/bff";
import { checkinKeyEnabled } from "@/lib/server/channels/partner";

export const dynamic = "force-dynamic";

const KEY_RE = /^[A-Za-z0-9_-]{22}$/;
const NOT_FOUND = () => new BffError(404, "CHECKIN_LINK_NOT_FOUND", "Đường dẫn nhận phòng không tồn tại hoặc đã bị thu hồi.");

/**
 * PTN-P GET /api/checkin-key/<key> — the check-in page a partner sends to its guest (/nhan-phong/<key>): guide, times,
 * codes only inside the OD-5 window. No prices, no commission. Open while the web OR the partner flag is on.
 * agent-core counts failures per IP (x-ei-client-ip, 5 / 15 min); the key is never logged.
 */
export async function GET(req: Request, c: { params: Promise<{ key: string }> }) {
  const requestId = crypto.randomUUID();
  try {
    if (!(await checkinKeyEnabled())) throw NOT_FOUND();
    const env = await bffEnv();
    await rateLimit(env, req, "LOOKUP_RL");
    const { key } = await c.params;
    if (!KEY_RE.test(key)) throw NOT_FOUND();
    const r = await agent(env, req, "GET", `/internal/v1/web/checkin/key/${key}`);
    const res = ok(r.data, requestId, 200, { "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" });
    return res;
  } catch (err) {
    const res = fail(err, requestId);
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }
}
