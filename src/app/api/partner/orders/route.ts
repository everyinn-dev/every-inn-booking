import { agent, BffError } from "@/lib/server/bff";
import { partnerOk, partnerRoute } from "@/lib/server/channels/partner";

export const dynamic = "force-dynamic";

const BUCKETS = new Set(["active", "confirmed", "ended"]);

/** PTN-P GET /api/partner/orders?bucket=active|confirmed|ended&cursor= — "Đơn của tôi" (keyset, 30 per page). */
export async function GET(req: Request) {
  return partnerRoute(req, { limiter: "SEARCH_RL" }, async (ctx) => {
    const u = new URL(req.url);
    const bucket = u.searchParams.get("bucket") ?? "active";
    if (!BUCKETS.has(bucket)) throw new BffError(400, "VALIDATION_FAILED", "Tab không hợp lệ.");
    const cursor = u.searchParams.get("cursor");
    if (cursor !== null && !/^[A-Za-z0-9_-]{1,200}$/.test(cursor)) throw new BffError(400, "VALIDATION_FAILED", "Trang không hợp lệ.");
    const q = new URLSearchParams({ bucket, ...(cursor ? { cursor } : {}) });
    const r = await agent(ctx.env, req, "GET", `/internal/v1/web/partner/sessions?${q}`, undefined, { actor: ctx.actor });
    return partnerOk(ctx, r.data);
  });
}
