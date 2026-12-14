"use client";
/**
 * PTN-P /partner/dat-phong/<token> — the partner books like a web guest, acting as themselves:
 *   thông tin khách → bill chi tiết → "Thanh toán" (VietQR, auto / owner confirm) | "Request giá khác" (owner ✅/❌ on
 *   Telegram, 20′, no payment code meanwhile) → đã xác nhận → "Sao chép link check-in".
 * Realtime: the same long-poll as guests (< 1 s after ✅ / money in). Payment / waiting / ended parts are the guest
 * components on the partner channel. Every number on the bill comes from the session view (Core numbers).
 * Paid in full but not yet confirmed (owner's ✅ pending) → no pay button / QR / transfer code, a calm "Home đã nhận đủ".
 * `seenPrice` (`?gia=`) = the total shown on the search page; a different held total shows "Giá đã cập nhật …".
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { dayOf, mmss, stayLabel, timeOf, vnd } from "@/shared/booking-kit/format";
import { useLongPoll, useServerCountdown } from "@/shared/booking-kit/live";
import { LIVE_STATUSES, type SessionView } from "@/shared/booking-kit/types";
import { copyText, roomMedia } from "@/lib/booking/client";
import { formatVnPhone, toVnLocalPhone } from "@/lib/phone";
import { absoluteCheckinLink, awaitingConfirmAfterPaid, billRows, bpsLabel, heldPriceText, keepPartnerUi, paidFullText, partnerScreen, rejectedPopupKey, previewCommission, priceRequestError, priceRequestPlaceholder, priceRequestText } from "@/lib/booking/partnerView";
import { newActionKey, partnerChannel as ch } from "@/features/booking/channels/partner";
import { PREMIER_ROOMS } from "@/data/premierRooms";
import { Ended, PaymentPanel, useToast, Waiting } from "./CheckoutPage";

type Say = (t: string) => void;
const roomNumberOf = (s: SessionView) => PREMIER_ROOMS.find((r) => r.id === s.room.id)?.roomNumber ?? (s.room.id.split("-").pop() ?? s.room.id).toUpperCase();
const sessionUrl = (token: string) => `${ch.apiBase}/sessions/${token}`;
const noSubscribe = () => () => {};

export default function PartnerCheckoutPage({ token, initial, seenPrice = null }: { token: string; initial: SessionView | null; seenPrice?: number | null }) {
  const [toast, say] = useToast();
  const router = useRouter();
  const live = useLongPoll<SessionView>({
    url: (v) => `${sessionUrl(token)}/live?v=${v}`,
    initial,
    pick: (b) => (b as { data?: { session?: SessionView } }).data?.session ?? null,
  });
  const s = live.data;
  const left = useServerCountdown(s?.expiresAt, s?.serverNow);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [sheet, setSheet] = useState(false);
  // the price the partner saw vs the held total (Core) — computed once from the first paint, then `?gia=` is dropped
  const [heldNotice] = useState(() => heldPriceText(seenPrice, initial?.amountDue));
  useEffect(() => {
    if (seenPrice) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [seenPrice]);

  // "Mất kết nối" only for a live session, a visible tab and after ≥ 3 s without the long-poll answering
  const [offlineSeen, setOfflineSeen] = useState(false);
  const liveNow = !!live.data && LIVE_STATUSES.includes(live.data.status);
  useEffect(() => {
    if (live.online || !liveNow) return;
    const t = setTimeout(() => setOfflineSeen(document.visibilityState === "visible"), 3000);
    return () => {
      clearTimeout(t);
      setOfflineSeen(false);
    };
  }, [live.online, liveNow]);
  const offline = offlineSeen && !live.online && liveNow;

  // a status change that is not the partner's own save closes the edit view / price form (keepPartnerUi)
  const status = live.data?.status;
  const prevStatus = useRef(status);
  useEffect(() => {
    const prev = prevStatus.current;
    prevStatus.current = status;
    if (prev !== status && !keepPartnerUi(prev, status)) {
      setEditing(false);
      setAsking(false);
    }
  }, [status]);

  // ❌ from the owner: the reason pops up once (per request), then the guest + bill step is back (same hold, same clock)
  const rejectKey = rejectedPopupKey(token, live.data ?? null);
  const storedSeen = useSyncExternalStore(
    noSubscribe,
    () => (rejectKey ? window.sessionStorage.getItem(rejectKey) : null),
    () => null,
  );
  const [ackedKey, setAckedKey] = useState<string | null>(null);
  const showReject = !!rejectKey && storedSeen !== "1" && ackedKey !== rejectKey;
  const ackReject = () => {
    if (!rejectKey) return;
    try {
      window.sessionStorage.setItem(rejectKey, "1");
    } catch {
      /* private mode: the in-memory flag is enough */
    }
    setAckedKey(rejectKey);
    setEditing(true);
  };

  // the long-poll cannot tell "logged out" from "offline": ask /me once (a 401 there goes to the login page)
  useEffect(() => {
    if (live.online) return;
    const t = setTimeout(() => void ch.api("GET", `${ch.apiBase}/me`), 1500);
    return () => clearTimeout(t);
  }, [live.online]);

  const refresh = async () => {
    const r = await ch.api<{ session: SessionView }>("GET", sessionUrl(token));
    if (r.ok && r.data) live.setData(r.data.session);
  };

  if (!s) {
    return (
      <main className="bk-page">
        <div className="bk-wrap">
          <div className="bk-card bk-empty">
            <p className="bk-strong">Không tìm thấy đơn</p>
            <p className="bk-sub">Đường dẫn đã cũ, không đúng hoặc không thuộc tài khoản của bạn.</p>
            <Link className="bk-btn bk-btn-primary" style={{ marginTop: 12 }} href={ch.searchHref}>
              Tìm phòng
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const isLive = LIVE_STATUSES.includes(s.status);
  const paidFull = awaitingConfirmAfterPaid(s);
  const pr = s.priceRequest ?? null;
  // one step for "guest + bill" (pay, request a price, drop the room), one for paying (QR + bill + guest, ← back)
  const screen = partnerScreen(s, { editing: editing || showReject, asking });
  const onForm = screen === "form";
  const step = onForm ? 1 : isLive ? 2 : 3;
  const media = roomMedia(roomNumberOf(s));
  const cancel = async (thenSearch = false) => {
    setSheet(false);
    const r = await ch.api<{ session: SessionView }>("DELETE", sessionUrl(token));
    if (r.ok && r.data) {
      if (thenSearch) return router.push(ch.searchHref);
      live.setData(r.data.session);
    } else say(r.error?.message ?? "Chưa huỷ được, thử lại nhé.");
  };
  const update = (n: SessionView) => live.setData(n);

  let main: React.ReactNode;
  if (screen === "paid_waiting") {
    main = <PaidWaiting session={s} />;
  } else if (onForm) {
    main = (
      <GuestBillStep
        token={token}
        session={s}
        left={left}
        asking={asking}
        setAsking={setAsking}
        setEditing={setEditing}
        onPay={(n) => (update(n), setEditing(false), setAsking(false))}
        onSaved={update}
        onStale={refresh}
        onDrop={() => setSheet(true)}
        say={say}
      />
    );
  } else if (screen === "pay") {
    main = (
      <>
        <PaymentPanel token={token} session={s} onUpdate={update} say={say} onEdit={() => setEditing(true)} channel="partner" editLabel="← Sửa thông tin khách / bill" />
        <div className="bk-card">
          <div className="bk-section-label">Bill chi tiết</div>
          {pr ? <PriceBanner session={s} /> : null}
          <BillLines session={s} />
          <GuestSummary session={s} />
        </div>
      </>
    );
  } else if (screen === "price_waiting") {
    main = <PriceWaiting session={s} onCancel={() => setSheet(true)} />;
  } else if (screen === "waiting") {
    main = <Waiting session={s} />;
  } else if (screen === "done") {
    main = <Done session={s} say={say} onRefresh={refresh} />;
  } else if (screen === "price_ended") {
    main = <PriceEnded session={s} />;
  } else {
    main = <Ended session={s} channel="partner" />;
  }

  return (
    <main className="bk-page">
      {isLive ? (
        <div className="bk-timer" data-urgent={left < 120} role="timer" aria-live="off">
          <div className="bk-timer-inner">
            <span>{paidFull ? "Home đã nhận đủ tiền — đang chờ xác nhận đơn" : s.status === "payment_claimed" ? "Home đang đối soát — phòng vẫn được giữ" : s.status === "price_requested" ? "Đang chờ chủ duyệt giá — phòng vẫn được giữ" : ch.copy.timerHolding}</span>
            <b>{mmss(left)}</b>
          </div>
        </div>
      ) : null}
      <div className="bk-wrap">
        <div className="bk-steps" aria-hidden>
          {[1, 2, 3].map((i) => (
            <span key={i} className="bk-step" data-on={step >= i} />
          ))}
        </div>
        <div className="bk-checkout" data-final={!isLive}>
          <section>
            {heldNotice && isLive ? (
              <div className="bk-banner bk-banner-warn" role="status" style={{ marginBottom: 12 }}>
                {heldNotice}
              </div>
            ) : null}
            {main}
            {offline ? <p className="bk-help">Mất kết nối — đang thử lại…</p> : null}
          </section>
          <aside>
            <div className="bk-card">
              <div className="bk-summary">
                {media.image ? <img src={media.image} alt={s.room.label} /> : <div />}
                <div>
                  <div className="bk-strong">{s.room.label}</div>
                  <div className="bk-small bk-muted">{stayLabel({ bookingType: s.bookingType, shift: s.shift, earlyHours: s.earlyHours, lateHours: s.lateHours, checkinAt: s.checkinAt, checkoutAt: s.checkoutAt })}</div>
                  <div className="bk-small bk-muted">
                    {s.numGuests} khách{s.guest?.name ? ` · ${s.guest.name}` : ""}
                  </div>
                </div>
              </div>
              <div className="bk-times">
                <div className="bk-time">
                  <span>Nhận phòng</span>
                  <strong>{timeOf(s.checkinAt)}</strong>
                  <span>{dayOf(s.checkinAt)}</span>
                </div>
                <div className="bk-time">
                  <span>Trả phòng</span>
                  <strong>{timeOf(s.checkoutAt)}</strong>
                  <span>{dayOf(s.checkoutAt)}</span>
                </div>
              </div>
              {s.segments?.length ? (
                <div style={{ marginTop: 12 }}>
                  <div className="bk-section-label">Ghép phòng</div>
                  <ul className="bk-plan-segs">
                    {s.segments.map((x, i) => (
                      <li key={`${x.roomId}-${i}`}>
                        <span>
                          {x.roomName ?? x.roomId} · {timeOf(x.checkinAt)} {dayOf(x.checkinAt)} → {timeOf(x.checkoutAt)} {dayOf(x.checkoutAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <hr className="bk-hr" />
              <div className="bk-amounts" style={{ marginTop: 0 }}>
                <div className="bk-between" data-kind="total">
                  <span>Tổng đơn</span>
                  <span>{vnd(s.amountDue)}</span>
                </div>
                {s.commission ? (
                  <div className="bk-between" data-kind="commission">
                    <span>Hoa hồng ({bpsLabel(s.commission.bps)})</span>
                    <span>{vnd(s.commission.amount)}</span>
                  </div>
                ) : null}
              </div>
              {s.can.cancel ? (
                <div className="bk-between" style={{ marginTop: 12 }}>
                  <button type="button" className="bk-link" onClick={() => setSheet(true)}>
                    Chọn phòng khác
                  </button>
                  <button type="button" className="bk-btn bk-btn-danger" style={{ minHeight: 40 }} onClick={() => setSheet(true)}>
                    Bỏ phòng này
                  </button>
                </div>
              ) : null}
            </div>
            {s.timeline.length ? (
              <div className="bk-card">
                <div className="bk-section-label">Tiến trình</div>
                <ul className="bk-timeline">
                  {s.timeline.map((e, i) => (
                    <li key={`${e.event}-${i}`}>
                      <span>{e.label}</span>
                      <time>{timeOf(e.at)}</time>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </aside>
        </div>
      </div>

      {sheet ? (
        <>
          <div className="bk-scrim" onClick={() => setSheet(false)} />
          <div className="bk-sheet" role="dialog" aria-modal="true" aria-labelledby="bk-sheet-title">
            <h3 id="bk-sheet-title">Bỏ phòng này?</h3>
            <p className="bk-sub">
              Phòng {s.room.label} sẽ được trả lại ngay cho khách khác.{s.status === "price_requested" ? " Request giá đang chờ cũng được đóng." : " Nếu bạn đã chuyển khoản, đừng huỷ — bấm “Tôi đã chuyển khoản”."}
            </p>
            <div style={{ marginTop: 16 }}>
              <button type="button" className="bk-btn bk-btn-primary bk-btn-block" onClick={() => setSheet(false)}>
                Tiếp tục giữ phòng
              </button>
              {s.status !== "price_requested" ? (
                <button type="button" className="bk-btn bk-btn-outline bk-btn-block" onClick={() => void cancel(true)}>
                  Bỏ phòng này & chọn phòng khác
                </button>
              ) : null}
              <button type="button" className="bk-btn bk-btn-danger bk-btn-block" onClick={() => void cancel()}>
                Huỷ đơn
              </button>
            </div>
          </div>
        </>
      ) : null}
      {showReject && pr ? (
        <>
          <div className="bk-scrim" />
          <div className="bk-sheet" role="alertdialog" aria-modal="true" aria-labelledby="bk-reject-title">
            <h3 id="bk-reject-title">Chủ không duyệt giá {vnd(pr.proposedPrice)}</h3>
            <p className="bk-sub">{pr.reason?.trim() ? `Lý do: ${pr.reason.trim()}` : "Chủ chưa ghi lý do."}</p>
            <p className="bk-small bk-muted" style={{ marginTop: 8 }}>
              Phòng vẫn đang được giữ (còn {mmss(left)}). Bạn có thể sửa thông tin khách, gửi lại giá khác, thanh toán giá hệ thống {vnd(s.amountDue)} hoặc bỏ phòng.
            </p>
            <div style={{ marginTop: 16 }}>
              <button type="button" className="bk-btn bk-btn-primary bk-btn-block" onClick={ackReject} autoFocus>
                Đã hiểu — quay lại bill
              </button>
            </div>
          </div>
        </>
      ) : null}
      {toast ? (
        <div className="bk-toast" role="status">
          {toast}
        </div>
      ) : null}
    </main>
  );
}

// ── bill ────────────────────────────────────────────────────────────────────────────────────

export function BillLines({ session: s }: { session: SessionView }) {
  return (
    <div className="bk-bill" aria-label="Bill chi tiết">
      {billRows(s).map((r, i) => (
        <div key={`${r.label}-${i}`} className="bk-bill-row" data-kind={r.kind}>
          <div className="bk-between">
            <span>{r.label}</span>
            <span>{r.value}</span>
          </div>
          {r.note ? <small>{r.note}</small> : null}
        </div>
      ))}
    </div>
  );
}

function PaidWaiting({ session: s }: { session: SessionView }) {
  return (
    <div className="bk-card" aria-live="polite">
      <h1 className="bk-title" style={{ marginTop: 0 }}>
        Bill chi tiết
      </h1>
      <div className="bk-banner bk-banner-info" role="status" style={{ flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
        <b>{paidFullText(s.paidAmount)}</b>
        <span>Bạn không cần chuyển thêm. Trang tự cập nhật khi Home xác nhận — không cần tải lại.</span>
      </div>
      <BillLines session={s} />
    </div>
  );
}

function PriceBanner({ session: s }: { session: SessionView }) {
  const t = priceRequestText(s.priceRequest!);
  const cls = t.tone === "success" ? "bk-banner-success" : t.tone === "danger" ? "bk-banner-danger" : t.tone === "info" ? "bk-banner-info" : "";
  return (
    <div className={`bk-banner ${cls}`} role="status" style={{ flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
      <b>{t.title}</b>
      <span>{t.detail}</span>
    </div>
  );
}

// ── step 1: the guest the partner books for + the bill, all on one card ─────────────────────

type Draft = { name: string; phone: string; social: string; eta: string; note: string };

/** What the partner typed last time (agent-core returns its own guest's contact to the partner, never to a guest). */
function draftOf(s: SessionView): Draft {
  const g = s.guest;
  const phone = toVnLocalPhone(g?.phone) ?? "";
  const zalo = g?.zalo && toVnLocalPhone(g.zalo) !== phone ? g.zalo : "";
  return { name: g?.name ?? "", phone: phone ? formatVnPhone(phone) : "", social: g?.instagram ?? g?.facebook ?? zalo ?? "", eta: g?.eta ?? "", note: g?.note ?? "" };
}
const sameDraft = (a: Draft, b: Draft) =>
  a.name.trim() === b.name.trim() && (toVnLocalPhone(a.phone) ?? a.phone.trim()) === (toVnLocalPhone(b.phone) ?? b.phone.trim()) && a.social.trim() === b.social.trim() && a.eta === b.eta && a.note.trim() === b.note.trim();

function GuestBillStep({
  token,
  session: s,
  left,
  asking,
  setAsking,
  setEditing,
  onPay,
  onSaved,
  onStale,
  onDrop,
  say,
}: {
  token: string;
  session: SessionView;
  left: number;
  asking: boolean;
  setAsking: (v: boolean) => void;
  setEditing: (v: boolean) => void;
  onPay: (s: SessionView) => void;
  onSaved: (s: SessionView) => void;
  onStale: () => Promise<void>;
  onDrop: () => void;
  say: Say;
}) {
  const saved = draftOf(s);
  const [d, setD] = useState<Draft>(saved);
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement>) => setD((x) => ({ ...x, [k]: e.target.value }));
  const [busy, setBusy] = useState<"pay" | "price" | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const pr = s.priceRequest ?? null;
  // a price request needs the guest saved first; it is offered while nothing is paid / asked yet (agent-core decides)
  const canAskPrice = s.status === "holding" ? !pr && !s.segments?.length && s.paidAmount === 0 : !!s.can.requestPrice;

  /** Validate, then PATCH only when something changed (or the guest was never saved) — one Telegram card edit. */
  const save = async (): Promise<SessionView | null> => {
    const errs: Record<string, string> = {};
    if (d.name.trim().length < 2) errs.name = "Nhập tên khách.";
    const phone = toVnLocalPhone(d.phone);
    if (d.phone.trim() && !phone) errs.phone = "Số di động Việt Nam 10 số, vd 0906 123 456 hoặc +84 906 123 456.";
    if (!d.phone.trim() && !d.social.trim()) errs.phone = "Cần SĐT khách hoặc một tài khoản Zalo / Instagram / Facebook.";
    setErrors(errs);
    if (Object.keys(errs).length) return null;
    if (s.status !== "holding" && sameDraft(d, saved)) return s;
    const r = await ch.api<{ session: SessionView }>("PATCH", sessionUrl(token), {
      guestName: d.name.trim(),
      ...(phone ? { guestPhone: phone } : {}),
      ...(d.social.trim() ? { guestSocial: d.social.trim() } : {}),
      numGuests: s.numGuests,
      ...(d.eta ? { eta: d.eta } : {}),
      ...(d.note.trim() ? { note: d.note.trim() } : {}),
    });
    if (r.ok && r.data) {
      setD(draftOf(r.data.session));
      return r.data.session;
    }
    const code = r.error?.code;
    if (code === "INVALID_PHONE" || code === "GUEST_CONTACT_REQUIRED") setErrors({ phone: r.error!.message });
    else if (code === "VALIDATION_FAILED" && r.error?.details?.field === "guestName") setErrors({ name: r.error.message });
    say(r.error?.message ?? "Chưa lưu được, thử lại nhé.");
    return null;
  };

  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy("pay");
    const n = await save();
    setBusy(null);
    if (n) onPay(n);
  };
  const askPrice = async () => {
    if (busy) return;
    setBusy("price");
    const n = await save();
    setBusy(null);
    if (!n) return;
    // the save moves holding → awaiting_payment: stay on this step (editing) with the price form open, not the QR
    setEditing(true);
    if (n.can.requestPrice) setAsking(true);
    else say("Đơn này không request giá được nữa.");
    if (n !== s) onSaved(n);
  };

  return (
    <div className="bk-card">
      {/* the guest fields are their own form: the price form below is a sibling, never nested (a nested submit
          bubbled to "Thanh toán" in React) */}
      <form id="bk-guest-form" onSubmit={pay} noValidate>
      <h1 className="bk-title" style={{ marginTop: 0 }}>
        Thông tin khách & bill
      </h1>
      <p className="bk-sub">Home dùng thông tin này để liên hệ khách và gửi hướng dẫn nhận phòng.</p>
      <label className="bk-field">
        <span className="bk-field-label">
          Tên khách <span style={{ color: "var(--bk-danger)" }}>*</span>
        </span>
        <input className="bk-input" value={d.name} onChange={set("name")} aria-invalid={!!errors.name} placeholder="Nguyễn Văn An" maxLength={120} autoComplete="off" />
        {errors.name ? <p className="bk-error-text">{errors.name}</p> : null}
      </label>
      <div className="bk-grid-2">
        <label className="bk-field">
          <span className="bk-field-label">SĐT khách</span>
          <input className="bk-input" type="tel" inputMode="tel" value={d.phone} onChange={set("phone")} onBlur={() => setD((x) => ({ ...x, phone: toVnLocalPhone(x.phone) ? formatVnPhone(x.phone) : x.phone }))} aria-invalid={!!errors.phone} placeholder="0906 123 456" autoComplete="off" />
        </label>
        <label className="bk-field">
          <span className="bk-field-label">Zalo / Instagram / Facebook</span>
          <input className="bk-input" value={d.social} onChange={set("social")} placeholder="@tenkhach hoặc link" maxLength={200} autoComplete="off" />
        </label>
      </div>
      {errors.phone ? <p className="bk-error-text">{errors.phone}</p> : <p className="bk-field-hint">Cần SĐT hoặc ít nhất một tài khoản mạng xã hội của khách.</p>}
      <div className="bk-grid-2">
        <div className="bk-field">
          <span className="bk-field-label">Số khách</span>
          <div className="bk-input" aria-readonly style={{ display: "flex", alignItems: "center" }}>
            {s.numGuests} khách
          </div>
        </div>
        <label className="bk-field">
          <span className="bk-field-label">Giờ đến dự kiến</span>
          <input className="bk-input" type="time" step={1800} value={d.eta} onChange={set("eta")} />
        </label>
      </div>
      <label className="bk-field">
        <span className="bk-field-label">Ghi chú cho Home</span>
        <input className="bk-input" value={d.note} onChange={set("note")} placeholder="Vd: khách cần thêm khăn" maxLength={300} />
      </label>
      </form>

      <hr className="bk-hr" />
      {pr ? <PriceBanner session={s} /> : null}
      {s.priceNotice ? (
        <div className="bk-banner bk-banner-warn" role="status">
          Giá vừa thay đổi: <s>{vnd(s.priceNotice.oldPayable)}</s> → <b>{vnd(s.priceNotice.newPayable)}</b>
          {s.priceNotice.oldPromotion ? ` (ưu đãi “${s.priceNotice.oldPromotion}” ${s.priceNotice.reason === "PROMOTION_ENDED" ? "đã hết" : "vừa đổi"})` : ""}.
        </div>
      ) : null}
      <BillLines session={s} />
      <p className="bk-help">Giá đã gồm ưu đãi công khai — không áp mã ưu đãi / voucher cho đơn partner. Giữ phòng còn {mmss(left)}.</p>

      {asking ? (
        <PriceRequestForm token={token} session={s} onDone={(n) => (n ? onSaved(n) : void onStale(), setAsking(false))} onStale={onStale} onClose={() => setAsking(false)} say={say} />
      ) : (
        <div style={{ display: "grid", gap: 8, marginTop: 16 }}>
          <button type="submit" form="bk-guest-form" className="bk-btn bk-btn-primary bk-btn-block" disabled={!!busy}>
            {busy === "pay" ? "Đang lưu…" : `Thanh toán ${vnd(s.remaining || s.amountDue)}`}
          </button>
          {canAskPrice ? (
            <button type="button" className="bk-btn bk-btn-outline bk-btn-block" onClick={() => void askPrice()} disabled={!!busy}>
              {busy === "price" ? "Đang lưu…" : "Request giá khác"}
            </button>
          ) : null}
          {s.can.cancel ? (
            <button type="button" className="bk-btn bk-btn-ghost bk-btn-block" onClick={onDrop} disabled={!!busy}>
              Bỏ phòng này / chọn lại phòng
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

/** Read-only guest block on the payment step (what the bill and the check-in message go out with). */
function GuestSummary({ session: s }: { session: SessionView }) {
  const g = s.guest;
  if (!g) return null;
  const d = draftOf(s);
  const rows = [
    ["Khách", d.name],
    ["SĐT", d.phone],
    ["Mạng xã hội", d.social],
    ["Giờ đến dự kiến", d.eta],
    ["Ghi chú", d.note],
  ].filter(([, v]) => v);
  return (
    <div style={{ marginTop: 12 }}>
      <div className="bk-section-label">Thông tin khách</div>
      <div className="bk-amounts" style={{ marginTop: 4 }}>
        {rows.map(([k, v]) => (
          <div key={k} className="bk-between">
            <span>{k}</span>
            <span style={{ textAlign: "right", overflowWrap: "anywhere" }}>{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── "Request giá khác" ──────────────────────────────────────────────────────────────────────

const digits = (v: string) => Number(v.replace(/\D/g, "").slice(0, 12)) || 0;

function PriceRequestForm({ token, session: s, onDone, onStale, onClose, say }: { token: string; session: SessionView; onDone: (n: SessionView | null) => void; onStale: () => Promise<void>; onClose: () => void; say: Say }) {
  const [raw, setRaw] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // one Idempotency-Key per user action: kept for a retry of the same (price, note), new once the input changes
  const action = useRef<{ key: string; sig: string } | null>(null);
  const price = digits(raw);
  const bps = s.commission?.bps ?? 1000;
  const total = s.amountDue;
  const reasonOk = note.trim().length >= 2;
  const valid = price > 0 && reasonOk;
  const inlineError = priceRequestError(price, total, raw.replace(/\D/g, "").length > 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!valid) {
      setError(price > 0 ? "Nhập lý do để chủ duyệt." : "Nhập giá đề xuất.");
      return;
    }
    const sig = `${price}|${note.trim()}|${s.version}`;
    if (!action.current || action.current.sig !== sig) action.current = { key: newActionKey(), sig };
    setBusy(true);
    setError(null);
    const r = await ch.api<{ session: SessionView }>("POST", `${sessionUrl(token)}/price-request`, { price, note: note.trim(), expectedVersion: s.version, expectedTotal: total }, { "Idempotency-Key": action.current.key });
    setBusy(false);
    if (r.ok) {
      action.current = null;
      say("Đã gửi request giá — chờ chủ duyệt");
      return onDone(r.data?.session ?? null);
    }
    const code = r.error?.code;
    if (r.status === 0 || r.status >= 500) {
      // same key on the next press: a request that did reach agent-core is replayed, never doubled
      setError(r.error?.message ?? "Chưa gửi được, thử lại nhé.");
      return;
    }
    action.current = null;
    if (code === "PRICE_OUT_OF_RANGE" || code === "PRICE_REASON_REQUIRED") return setError(r.error!.message);
    if (code === "PRICE_CHANGED" || code === "VERSION_CONFLICT") {
      say("Bill vừa thay đổi — kiểm tra lại giá rồi gửi lại nhé.");
      await onStale();
      return;
    }
    say(r.error?.message ?? "Chưa gửi được request giá.");
    if (code === "PRICE_REQUEST_NOT_ALLOWED") {
      await onStale();
      onClose();
    }
  };

  return (
    <form className="bk-note" style={{ marginTop: 16 }} onSubmit={submit} noValidate aria-label="Request giá khác">
      <div className="bk-strong">Request giá khác</div>
      <p className="bk-small bk-muted">Chủ duyệt trên Telegram (tối đa 20 phút, đồng hồ giữ phòng vẫn chạy). Trong lúc chờ chưa có mã thanh toán.</p>
      <label className="bk-field">
        <span className="bk-field-label">Giá bán khách mới (giá hệ thống {vnd(total)})</span>
        <input className="bk-input" inputMode="numeric" value={price ? price.toLocaleString("vi-VN").replace(/,/g, ".") : ""} onChange={(e) => setRaw(e.target.value)} placeholder={priceRequestPlaceholder(total)} aria-invalid={!!(error || inlineError)} />
        {inlineError ? <p className="bk-error-text">{inlineError}</p> : null}
      </label>
      <p className="bk-small" aria-live="polite">
        {price > 0 ? (
          <>
            Hoa hồng mới ≈ <b>{vnd(previewCommission(price, bps))}</b> ({bpsLabel(bps)} của {vnd(price)})
          </>
        ) : (
          `Hoa hồng vẫn là ${bpsLabel(bps)} của giá bán khách.`
        )}
      </p>
      <label className="bk-field">
        <span className="bk-field-label">
          Lý do <span style={{ color: "var(--bk-danger)" }}>*</span>
        </span>
        <input className="bk-input" value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} maxLength={200} placeholder="Vd: khách quen, ở 3 đêm" aria-invalid={!!error && !reasonOk} />
      </label>
      {error && !inlineError ? <p className="bk-error-text">{error}</p> : null}
      <div className="bk-row" style={{ marginTop: 12 }}>
        <button type="button" className="bk-btn bk-btn-ghost" onClick={onClose} disabled={busy}>
          Đóng
        </button>
        <button type="submit" className="bk-btn bk-btn-primary" style={{ flex: 1 }} disabled={busy || !valid}>
          {busy ? "Đang gửi…" : "Gửi request giá"}
        </button>
      </div>
    </form>
  );
}

function PriceWaiting({ session: s, onCancel }: { session: SessionView; onCancel: () => void }) {
  const pr = s.priceRequest;
  const left = useServerCountdown(pr?.expiresAt ?? s.expiresAt, s.serverNow);
  return (
    <div className="bk-card bk-wait" aria-live="polite">
      <div className="bk-spinner" role="progressbar" aria-label="Đang chờ phản hồi" />
      <h1 className="bk-title">Đang chờ chủ phản hồi giá</h1>
      {pr ? (
        <div className="bk-amounts" style={{ width: "100%" }}>
          <div className="bk-between">
            <span>Giá hệ thống</span>
            <span>{vnd(pr.systemTotal)}</span>
          </div>
          <div className="bk-between" data-kind="total">
            <span>Giá bạn đề xuất</span>
            <span>{vnd(pr.proposedPrice)}</span>
          </div>
          <div className="bk-between" data-kind="commission">
            <span>Hoa hồng nếu được duyệt</span>
            <span>{vnd(pr.proposedCommission)}</span>
          </div>
        </div>
      ) : null}
      <p className="bk-sub">
        Giữ phòng còn <b>{mmss(left)}</b> — chủ ✅ thì bill đổi sang giá mới và hiện mã thanh toán; chủ ❌ thì bạn xem lý do rồi quay lại bill để sửa, gửi lại hoặc thanh toán giá hệ thống. Hết giờ thì phòng được trả lại.
      </p>
      <p className="bk-small bk-muted">Chưa có mã thanh toán trong lúc chờ duyệt — đừng chuyển khoản.</p>
      {s.can.cancel ? (
        <button type="button" className="bk-btn bk-btn-ghost" onClick={onCancel}>
          Huỷ đơn
        </button>
      ) : null}
    </div>
  );
}

function PriceEnded({ session: s }: { session: SessionView }) {
  const t = priceRequestText(s.priceRequest!);
  return (
    <div className="bk-card bk-empty">
      <p className="bk-strong">{t.title}</p>
      <p className="bk-sub">{t.detail}</p>
      <Link className="bk-btn bk-btn-primary" style={{ marginTop: 12 }} href={ch.searchHref}>
        Đặt lại
      </Link>
    </div>
  );
}

// ── step 3 ──────────────────────────────────────────────────────────────────────────────────

function Done({ session: s, say, onRefresh }: { session: SessionView; say: Say; onRefresh: () => Promise<void> }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const link = origin ? absoluteCheckinLink(origin, s.checkinLink) : null;
  return (
    <div className="bk-card bk-done">
      <div className="bk-done-icon" aria-hidden>
        ✓
      </div>
      <h1 className="bk-title">Đặt phòng thành công!</h1>
      <p className="bk-sub">
        Mã đặt phòng <b style={{ color: "var(--c-black)" }}>{s.bookingId}</b>
      </p>
      <div style={{ width: "100%", textAlign: "left" }}>
        <BillLines session={s} />
      </div>
      {link ? (
        <>
          <button type="button" className="bk-btn bk-btn-primary bk-btn-block" style={{ marginTop: 8 }} onClick={async () => say((await copyText(link)) ? "Đã sao chép link check-in — gửi cho khách nhé" : "Không sao chép được — giữ lâu vào link để copy")}>
            Sao chép link check-in
          </button>
          <p className="bk-small bk-muted" style={{ wordBreak: "break-all" }}>
            {link}
          </p>
          <p className="bk-small bk-muted">Link chỉ có hướng dẫn và mã cửa (hiện trước giờ nhận phòng), không có giá hay hoa hồng.</p>
        </>
      ) : (
        <button type="button" className="bk-btn bk-btn-outline bk-btn-block" style={{ marginTop: 8 }} onClick={() => void onRefresh()}>
          Link check-in đang được tạo — bấm để tải lại
        </button>
      )}
      <Link className="bk-btn bk-btn-ghost bk-btn-block" href={ch.searchHref}>
        ＋ Đặt thêm đơn khác
      </Link>
      <a className="bk-btn bk-btn-ghost bk-btn-block" href="/partner/don" target="_blank" rel="noopener">
        Đơn của tôi ↗
      </a>
    </div>
  );
}
