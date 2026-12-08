"use client";
/**
 * PTN-L partner branch of /dat-phong/<token> (session.audience === "partner"):
 *  - PartnerForm: "Đặt phòng cho khách của bạn" — guest info (no promo / voucher), the amounts box, "Gửi yêu cầu đặt
 *    phòng" (PATCH guest → submit-request with one Idempotency-Key per click; PRICE_CHANGED → show the new total and
 *    ask to confirm). No QR payment: the guest pays the hotel directly.
 *  - PartnerRequestView: the request status (the page long-polls the session; /live wakes when the request changes).
 *    PTN-O: the partner keeps selling — "＋ Đặt thêm đơn khác" (same search, same tab), "Xem đơn của tôi ↗"
 *    (/doi-tac/don?id=…, new tab) and "Huỷ yêu cầu" while open. No link to Admin any more.
 */
import { useState } from "react";
import Link from "next/link";
import { dayOf, timeOf, vnd } from "@/shared/booking-kit/format";
import { api, newNonce } from "@/lib/booking/client";
import { orderHref, searchHref } from "@/lib/booking/partnerOrders";
import { partnerAmountLines, REQUEST_OPEN, requestStatusText, type PartnerPricing, type PartnerSessionView, type SessionSegment } from "@/lib/booking/partnerView";

type Say = (t: string) => void;
const idemKey = () => `ptn-${newNonce()}`;

export function PartnerAmounts({ pricing, note = true }: { pricing: PartnerPricing; note?: boolean }) {
  return (
    <div className="bk-amounts">
      {partnerAmountLines(pricing).map((l) => (
        <div key={l.label} className={`bk-between${l.kind === "discount" ? " bk-discount" : ""}`} data-kind={l.kind}>
          <span>{l.label}</span>
          <span>{l.value}</span>
        </div>
      ))}
      {note ? <p className="bk-help" style={{ marginTop: 2 }}>Khách thanh toán trực tiếp cho khách sạn.</p> : null}
    </div>
  );
}

export function PartnerSegments({ segments }: { segments: SessionSegment[] }) {
  return (
    <div style={{ marginTop: 12 }}>
      <div className="bk-section-label">Ghép phòng</div>
      <ul className="bk-plan-segs">
        {segments.map((s, i) => (
          <li key={`${s.roomId}-${i}`}>
            <span>
              {s.roomName} · {timeOf(s.checkinAt)} {dayOf(s.checkinAt)} → {timeOf(s.checkoutAt)} {dayOf(s.checkoutAt)}
            </span>
            <span>{vnd(s.price)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

async function fetchSession(token: string): Promise<PartnerSessionView | null> {
  const r = await api<{ session: PartnerSessionView }>("GET", `/api/guest/sessions/${token}`);
  return r.ok && r.data ? r.data.session : null;
}

export function PartnerForm({ token, session: s, onUpdate, say }: { token: string; session: PartnerSessionView; onUpdate: (s: PartnerSessionView) => void; say: Say }) {
  const g = s.guest;
  const [name, setName] = useState(g?.name ?? "");
  const [phone, setPhone] = useState(g?.phone ?? "");
  const [zalo, setZalo] = useState(g?.zalo ?? "");
  const [ig, setIg] = useState(g?.instagram ?? "");
  const [fb, setFb] = useState(g?.facebook ?? "");
  const [note, setNote] = useState(g?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // PRICE_CHANGED: the old total the partner saw → the new one is in session.partnerPricing
  const [priceChanged, setPriceChanged] = useState<{ from: number; to: number } | null>(null);
  const pricing = s.partnerPricing ?? null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = "Nhập tên khách.";
    const cleanPhone = phone.replace(/\D/g, "").replace(/^84/, "0");
    if (phone.trim() && !/^0\d{9,10}$/.test(cleanPhone)) errs.phone = "Số điện thoại chưa đúng (vd 0906 123 456).";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (!pricing) {
      say("Chưa có giá cho phòng này, bạn tải lại trang nhé.");
      return;
    }
    setBusy(true);
    try {
      const saved = await api<{ session: PartnerSessionView }>("PATCH", `/api/guest/sessions/${token}`, {
        guest: { name: name.trim(), phone: phone.trim() ? cleanPhone : undefined, zalo: zalo || undefined, instagram: ig || undefined, facebook: fb || undefined, note: note || undefined },
      });
      if (!saved.ok || !saved.data) {
        say(saved.error?.message ?? "Chưa lưu được thông tin khách, thử lại nhé.");
        return;
      }
      const expected = saved.data.session.partnerPricing?.guestTotal ?? pricing.guestTotal;
      const r = await api<{ session?: PartnerSessionView }>("POST", `/api/guest/sessions/${token}/submit-request`, { expectedGuestTotal: expected }, { "Idempotency-Key": idemKey() });
      if (r.ok) {
        setPriceChanged(null);
        const next = r.data?.session ?? (await fetchSession(token));
        if (next) onUpdate(next);
        say("Đã gửi yêu cầu — chờ chủ nhà duyệt");
        return;
      }
      if (r.error?.code === "PRICE_CHANGED") {
        const fresh = await fetchSession(token);
        if (fresh) {
          onUpdate(fresh);
          setPriceChanged({ from: expected, to: fresh.partnerPricing?.guestTotal ?? expected });
        }
        return;
      }
      say(r.error?.message ?? "Chưa gửi được yêu cầu, thử lại nhé.");
      if (r.error?.code === "HOLD_EXPIRED" || r.error?.code === "HOLD_MISMATCH" || r.error?.code === "DUPLICATE_REQUEST") {
        const fresh = await fetchSession(token);
        if (fresh) onUpdate(fresh);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="bk-card" onSubmit={submit} noValidate>
      <h1 className="bk-title" style={{ marginTop: 0 }}>
        Đặt phòng cho khách của bạn
      </h1>
      <p className="bk-sub">Chủ nhà duyệt yêu cầu và tạo đơn. Khách thanh toán trực tiếp cho khách sạn.</p>
      <label className="bk-field">
        <span className="bk-field-label">
          Tên khách <span style={{ color: "var(--bk-danger)" }}>*</span>
        </span>
        <input className="bk-input" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} placeholder="Nguyễn Văn An" maxLength={120} />
        {errors.name ? <p className="bk-error-text">{errors.name}</p> : null}
      </label>
      <label className="bk-field">
        <span className="bk-field-label">SĐT khách</span>
        <span className="bk-field-hint">Cần SĐT hoặc ít nhất một tài khoản Instagram / Facebook / Zalo để liên hệ khách.</span>
        <input className="bk-input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={!!errors.phone} placeholder="0901 234 567" />
        {errors.phone ? <p className="bk-error-text">{errors.phone}</p> : null}
      </label>
      <div className="bk-grid-2">
        <label className="bk-field">
          <span className="bk-field-label">Instagram</span>
          <input className="bk-input" value={ig} onChange={(e) => setIg(e.target.value)} placeholder="@tenkhach" maxLength={120} />
        </label>
        <label className="bk-field">
          <span className="bk-field-label">Facebook</span>
          <input className="bk-input" value={fb} onChange={(e) => setFb(e.target.value)} placeholder="Tên / link" maxLength={200} />
        </label>
      </div>
      <label className="bk-field">
        <span className="bk-field-label">Zalo</span>
        <input className="bk-input" value={zalo} onChange={(e) => setZalo(e.target.value)} placeholder="SĐT Zalo / tên" maxLength={120} />
      </label>
      <label className="bk-field">
        <span className="bk-field-label">Ghi chú</span>
        <input className="bk-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Vd: khách đến khoảng 21h15" maxLength={300} />
      </label>

      {priceChanged ? (
        <div className="bk-banner bk-banner-warn" role="status" style={{ marginTop: 16 }}>
          <span>
            Giá vừa thay đổi: <s>{vnd(priceChanged.from)}</s> → <b>{vnd(priceChanged.to)}</b>. Bấm “Gửi yêu cầu” lần nữa để xác nhận giá mới.
          </span>
        </div>
      ) : null}
      {pricing ? <PartnerAmounts pricing={pricing} /> : null}

      <button type="submit" className="bk-btn bk-btn-primary bk-btn-block" style={{ marginTop: 16 }} disabled={busy}>
        {busy ? "Đang gửi…" : priceChanged ? `Gửi yêu cầu với giá ${vnd(priceChanged.to)}` : "Gửi yêu cầu đặt phòng"}
      </button>
    </form>
  );
}

export function PartnerRequestView({
  token,
  session: s,
  onUpdate,
  say,
}: {
  token: string;
  session: PartnerSessionView;
  onUpdate: (s: PartnerSessionView) => void;
  say: Say;
}) {
  const r = s.request!;
  const t = requestStatusText(r);
  const open = REQUEST_OPEN.includes(r.status);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const again = searchHref(s);

  const cancel = async () => {
    if (busy) return;
    setBusy(true);
    setConfirm(false);
    try {
      const res = await api<{ session?: PartnerSessionView }>("POST", `/api/guest/sessions/${token}/cancel-request`, { expectedVersion: r.version }, { "Idempotency-Key": idemKey() });
      if (!res.ok) say(res.error?.message ?? "Chưa huỷ được, thử lại nhé.");
      const next = res.data?.session ?? (await fetchSession(token));
      if (next) onUpdate(next);
    } finally {
      setBusy(false);
    }
  };

  const banner = t.tone === "success" ? "bk-banner-success" : t.tone === "danger" ? "bk-banner-danger" : t.tone === "info" ? "bk-banner-info" : "";
  return (
    <div className={`bk-card${open ? " bk-wait" : ""}`} aria-live="polite">
      {open ? <div className="bk-pulse" aria-hidden /> : null}
      <h1 className="bk-title">{t.title}</h1>
      <div className={`bk-banner ${banner}`} style={{ justifyContent: "center" }}>
        {t.detail}
      </div>
      <p className="bk-small bk-muted">Mã yêu cầu: {r.ref}</p>
      {s.partnerPricing ? <PartnerAmounts pricing={s.partnerPricing} note={false} /> : null}
      <div style={{ display: "grid", gap: 8, marginTop: 12, width: "100%" }}>
        {open ? <p className="bk-small bk-muted">Yêu cầu này vẫn được theo dõi trong Đơn của tôi — bạn có thể đặt tiếp.</p> : null}
        <Link className="bk-btn bk-btn-primary bk-btn-block" href={again}>
          ＋ Đặt thêm đơn khác
        </Link>
        <a className="bk-btn bk-btn-outline bk-btn-block" href={orderHref(r.id)} target="_blank" rel="noopener">
          Xem đơn của tôi ↗
        </a>
        {open ? (
          confirm ? (
            <div className="bk-confirm" role="group" aria-label="Xác nhận huỷ yêu cầu">
              <p className="bk-small">Huỷ yêu cầu này? Phòng đang giữ sẽ được trả lại.</p>
              <button type="button" className="bk-btn bk-btn-danger bk-btn-block" onClick={cancel} disabled={busy}>
                {busy ? "Đang huỷ…" : "Huỷ yêu cầu"}
              </button>
              <button type="button" className="bk-btn bk-btn-ghost bk-btn-block" onClick={() => setConfirm(false)} disabled={busy}>
                Giữ yêu cầu
              </button>
            </div>
          ) : (
            <button type="button" className="bk-btn bk-btn-ghost bk-btn-block" onClick={() => setConfirm(true)} disabled={busy}>
              Huỷ yêu cầu
            </button>
          )
        ) : null}
      </div>
    </div>
  );
}
