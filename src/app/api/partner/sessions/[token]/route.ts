import { agent, readJson } from "@/lib/server/bff";
import { parsePartnerGuest, partnerOk, partnerRoute, sessionTokenOf } from "@/lib/server/channels/partner";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

/** PTN-P GET — the partner's own session (another partner's / a guest's token → 404 at agent-core). */
export async function GET(req: Request, c: Ctx) {
  return partnerRoute(req, {}, async (ctx) => {
    const r = await agent(ctx.env, req, "GET", `/internal/v1/web/sessions/${await sessionTokenOf(c)}`, undefined, { actor: ctx.actor });
    if (r.status === 304) return new Response(null, { status: 304, headers: { etag: r.etag ?? "", "Cache-Control": "private, no-store" } });
    return partnerOk(ctx, r.data);
  });
}

/** PTN-P PATCH — guest info { guestName, guestPhone | guestSocial, numGuests?, eta?, note? } (no promotion / voucher). */
export async function PATCH(req: Request, c: Ctx) {
  return partnerRoute(req, {}, async (ctx, r) => {
    const token = await sessionTokenOf(c);
    const body = parsePartnerGuest(await readJson(r));
    const res = await agent(ctx.env, req, "PATCH", `/internal/v1/web/sessions/${token}`, body, { actor: ctx.actor });
    return partnerOk(ctx, res.data);
  });
}

/** PTN-P DELETE — the partner cancels (also while a price request waits): the room goes back on sale. */
export async function DELETE(req: Request, c: Ctx) {
  return partnerRoute(req, {}, async (ctx) => {
    const res = await agent(ctx.env, req, "DELETE", `/internal/v1/web/sessions/${await sessionTokenOf(c)}`, undefined, { actor: ctx.actor });
    return partnerOk(ctx, res.data);
  });
}
