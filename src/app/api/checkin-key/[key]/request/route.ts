import { agent, BffError, bffEnv, fail, ok, rateLimit, readJson, sameOrigin } from "@/lib/server/bff";
import { checkinKeyEnabled } from "@/lib/server/channels/partner";
import { parseCheckinRequest } from "@/lib/server/checkinRequest";

export const dynamic = "force-dynamic";

const KEY_RE = /^[A-Za-z0-9_-]{22}$/;
const NOT_FOUND = () => new BffError(404, "CHECKIN_LINK_NOT_FOUND", "Đường dẫn nhận phòng không tồn tại hoặc đã bị thu hồi.");
const HEADERS = { "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer", "Cache-Control": "private, no-store" };

/**
 * CI-2 POST /api/checkin-key/<key>/request — the guest asks Home for an early check-in or to drop luggage early.
 * Body { kind: "early_checkin" | "luggage", arriveAt?: ISO, note?: ≤ 200 } → agent-core (3 / day per booking there).
 * Same gate as the GET: flag → LOOKUP_RL per IP → key shape. The key is never logged.
 */
export async function POST(req: Request, c: { params: Promise<{ key: string }> }) {
  const requestId = crypto.randomUUID();
  try {
    if (!(await checkinKeyEnabled())) throw NOT_FOUND();
    if (!sameOrigin(req)) throw new BffError(403, "FORBIDDEN", "Yêu cầu không hợp lệ.");
    const env = await bffEnv();
    await rateLimit(env, req, "LOOKUP_RL");
    const { key } = await c.params;
    if (!KEY_RE.test(key)) throw NOT_FOUND();
    const body = parseCheckinRequest(await readJson(req, 4 * 1024));
    const r = await agent(env, req, "POST", `/internal/v1/web/checkin/key/${key}/request`, body);
    return ok(r.data, requestId, r.status === 201 ? 201 : 200, HEADERS);
  } catch (err) {
    const res = fail(err, requestId);
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }
}
