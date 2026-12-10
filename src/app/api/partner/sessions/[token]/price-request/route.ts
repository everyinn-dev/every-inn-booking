import { agent, readJson } from "@/lib/server/bff";
import { idempotencyKeyOf, parsePriceRequest, partnerOk, partnerRoute, sessionTokenOf } from "@/lib/server/channels/partner";

export const dynamic = "force-dynamic";

/**
 * PTN-P POST — "Request giá khác" { price, note?, expectedVersion, expectedTotal } + Idempotency-Key (one per click,
 * reused on retry). 201 → session `price_requested` (no payment code until the owner answers). agent-core errors
 * pass through: 409 PRICE_CHANGED / VERSION_CONFLICT / PRICE_REQUEST_NOT_ALLOWED, 422 PRICE_OUT_OF_RANGE.
 */
export async function POST(req: Request, c: { params: Promise<{ token: string }> }) {
  return partnerRoute(req, { limiter: "PAID_RL", key: (p) => `price:${p.id}` }, async (ctx, r) => {
    const token = await sessionTokenOf(c);
    const key = idempotencyKeyOf(r);
    const body = parsePriceRequest(await readJson(r, 2048));
    const res = await agent(ctx.env, req, "POST", `/internal/v1/web/sessions/${token}/price-request`, body, { actor: ctx.actor, headers: { "idempotency-key": key } });
    return partnerOk(ctx, res.data, res.status);
  });
}
