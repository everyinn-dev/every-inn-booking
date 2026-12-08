"use client";
/**
 * PTN-O /doi-tac/don — "Đơn của tôi": the partner follows their booking requests on the landing (opened in a new tab
 * from the booking flow) and keeps selling from here.
 *  - tabs Đang chờ / Đã tạo đơn / Đã đóng, keyset "Tải thêm" per tab; every request lives in one map and is bucketed
 *    by its status, so a request that moves (approved…) shows up in the right tab at once.
 *  - live: the "all" feed is polled with ETag (304 = nothing new), adaptive 20 → 40 → 60 s, only while the tab is
 *    visible. A status change → banner "YC-… đã được duyệt — EI-…" + a "mới" dot until the card is opened
 *    (seen map in localStorage, so changes made while the page was closed are marked too).
 *  - detail: bottom sheet on phones, side panel on desktop, linkable with ?id=.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { api, newNonce, type ApiResult } from "@/lib/booking/client";
import { timeOf, vnd, whenOf } from "@/shared/booking-kit/format";
import {
  bookingStatusLabel,
  changeNotice,
  COMMISSION_LABEL,
  commissionAmount,
  commissionState,
  holdLine,
  ORDER_TABS,
  orderTab,
  orderTimeline,
  ORDERS_PATH,
  ownerChanges,
  pollDelayMs,
  searchHref,
  STATUS_BADGE,
  type Order,
  type OrderList,
  type OrderTab,
  type OrderStatus,
} from "@/lib/booking/partnerOrders";

const SEEN_KEY = "ei.partnerSeen";
type Seen = Record<string, OrderStatus>;

function readSeen(): Seen {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") as Seen;
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}
function writeSeen(s: Seen) {
  try {
    // keep the map small: the 300 most recent ids are plenty
    const entries = Object.entries(s).slice(-300);
    localStorage.setItem(SEEN_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* private mode */
  }
}

const loginUrl = (id: string | null) => `/doi-tac?next=${encodeURIComponent(id ? `${ORDERS_PATH}?id=${id}` : ORDERS_PATH)}`;

/** GET a list page; `etag` → If-None-Match (304 → data null). */
async function fetchList(status: string, cursor: string | null, etag: string | null): Promise<{ status: number; etag: string | null; data: OrderList | null; message?: string }> {
  const q = new URLSearchParams({ status });
  if (cursor) q.set("cursor", cursor);
  try {
    const res = await fetch(`/api/doi-tac/requests?${q}`, { cache: "no-store", headers: etag ? { "if-none-match": etag } : undefined });
    if (res.status === 304) return { status: 304, etag, data: null };
    const b = (await res.json().catch(() => null)) as { ok?: boolean; data?: OrderList; error?: { message?: string } } | null;
    if (res.ok && b?.ok && b.data) return { status: res.status, etag: res.headers.get("etag"), data: b.data };
    return { status: res.status, etag: null, data: null, message: b?.error?.message };
  } catch {
    return { status: 0, etag: null, data: null, message: "Mất kết nối mạng, bạn kiểm tra lại nhé." };
  }
}

const byNewest = (a: Order, b: Order) => (a.createdAt === b.createdAt ? (a.id < b.id ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1);

interface TabState {
  loaded: boolean;
  cursor: string | null;
  loading: boolean;
}
const emptyTabs = (): Record<OrderTab, TabState> => ({ open: { loaded: false, cursor: null, loading: false }, created: { loaded: false, cursor: null, loading: false }, closed: { loaded: false, cursor: null, loading: false } });

export default function PartnerOrders({ name, incomeUrl, initialId }: { name: string; incomeUrl: string | null; initialId: string | null }) {
  const [orders, setOrders] = useState<Record<string, Order>>({});
  const [tabs, setTabs] = useState<Record<OrderTab, TabState>>(emptyTabs);
  const [tab, setTab] = useState<OrderTab>("open");
  const [openCount, setOpenCount] = useState<number | null>(null);
  const [feedComplete, setFeedComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seen, setSeen] = useState<Seen>(() => (typeof window === "undefined" ? {} : readSeen()));
  const [selected, setSelected] = useState<string | null>(initialId);
  const [notice, setNotice] = useState<{ text: string; id: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // merge() keeps this in step with `orders` (read by the poll without re-subscribing)
  const ordersRef = useRef<Record<string, Order>>({});
  const etagRef = useRef<string | null>(null);
  const unchangedRef = useRef(0);

  // session gone (Admin 401): back to the login, then straight back here (same ?id=)
  const gone = useCallback(() => {
    window.location.href = loginUrl(new URLSearchParams(location.search).get("id"));
  }, []);

  /** Upsert a page into the map; returns the announcements for known requests whose status changed. */
  const merge = useCallback((list: Order[]): { text: string; id: string }[] => {
    const prev = ordersRef.current;
    const notes: { text: string; id: string }[] = [];
    for (const o of list) {
      const n = changeNotice(prev[o.id]?.status, o);
      if (n) notes.push({ text: n, id: o.id });
    }
    const next = { ...prev };
    for (const o of list) next[o.id] = o;
    ordersRef.current = next;
    setOrders(next);
    // first sight of a request: remember its status silently; a differing stored status keeps the "mới" dot
    setSeen((s) => {
      let changed = false;
      const out = { ...s };
      for (const o of list) {
        if (o.id in out) continue;
        out[o.id] = o.status;
        changed = true;
      }
      if (changed) writeSeen(out);
      return changed ? out : s;
    });
    return notes;
  }, []);

  // ── per-tab pages ("Tải thêm") ────────────────────────────────────────────────────────────
  // tabsRef mirrors `tabs` so the loader stays stable (the mount effect and the tab clicks share it)
  const tabsRef = useRef<Record<OrderTab, TabState>>(emptyTabs());
  const patchTab = useCallback((t: OrderTab, v: Partial<TabState>) => {
    tabsRef.current = { ...tabsRef.current, [t]: { ...tabsRef.current[t], ...v } };
    setTabs(tabsRef.current);
  }, []);
  const loadTab = useCallback(
    async (t: OrderTab, more: boolean) => {
      const st = tabsRef.current[t];
      if (st.loading || (more && !st.cursor) || (!more && st.loaded)) return;
      patchTab(t, { loading: true });
      const filter = ORDER_TABS.find((x) => x.key === t)!.filter;
      const r = await fetchList(filter, more ? st.cursor : null, null);
      if (r.status === 401) return gone();
      if (!r.data) {
        patchTab(t, { loading: false });
        setToast(r.message ?? "Chưa tải được, bạn thử lại nhé.");
        return;
      }
      merge(r.data.requests);
      setOpenCount(r.data.counts.open);
      patchTab(t, { loaded: true, loading: false, cursor: r.data.nextCursor });
    },
    [gone, merge, patchTab],
  );

  // ── feed (all) + live polling ──────────────────────────────────────────────────────────────
  const poll = useCallback(async (): Promise<boolean> => {
    const r = await fetchList("all", null, etagRef.current);
    if (r.status === 401) {
      gone();
      return false;
    }
    if (r.status === 304) return false;
    if (!r.data) {
      if (!Object.keys(ordersRef.current).length) setError(r.message ?? "Chưa tải được danh sách, bạn thử lại nhé.");
      return false;
    }
    setError(null);
    etagRef.current = r.etag;
    setOpenCount(r.data.counts.open);
    setFeedComplete(r.data.nextCursor === null);
    const notes = merge(r.data.requests);
    if (notes.length) setNotice(notes.length === 1 ? notes[0]! : { text: `${notes.length} yêu cầu vừa có cập nhật mới`, id: notes[0]!.id });
    return notes.length > 0;
  }, [gone, merge]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let alive = true;
    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (!alive || document.visibilityState !== "visible") return;
      timer = setTimeout(tick, pollDelayMs(unchangedRef.current));
    };
    const tick = async () => {
      const changed = await poll();
      unchangedRef.current = changed ? 0 : unchangedRef.current + 1;
      schedule();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        unchangedRef.current = 0;
        void tick();
      } else if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };
    // first the feed (all, ETag), then the first page of the "Đang chờ" tab
    void tick().then(() => loadTab("open", false));
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll, loadTab]);

  const showTab = (t: OrderTab) => {
    setTab(t);
    void loadTab(t, false);
  };

  useEffect(() => {
    if (!toast) return;
    const x = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(x);
  }, [toast]);
  useEffect(() => {
    if (!notice) return;
    const x = setTimeout(() => setNotice(null), 10_000);
    return () => clearTimeout(x);
  }, [notice]);

  // ── selection ⇄ ?id= ──────────────────────────────────────────────────────────────────────
  const markSeen = useCallback((o: Order | undefined) => {
    if (!o) return;
    setSeen((s) => {
      if (s[o.id] === o.status) return s;
      const out = { ...s, [o.id]: o.status };
      writeSeen(out);
      return out;
    });
  }, []);

  const select = useCallback((id: string | null) => {
    setSelected(id);
    const url = id ? `${ORDERS_PATH}?id=${encodeURIComponent(id)}` : ORDERS_PATH;
    if (`${location.pathname}${location.search}` !== url) history.pushState(null, "", url);
  }, []);

  const closeDetail = useCallback(() => select(null), [select]);
  const onDetailChanged = useCallback(
    (o: Order) => {
      merge([o]);
      markSeen(o);
    },
    [merge, markSeen],
  );

  useEffect(() => {
    const onPop = () => setSelected(new URLSearchParams(location.search).get("id"));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);


  const list = useMemo(() => Object.values(orders).filter((o) => orderTab(o.status) === tab).sort(byNewest), [orders, tab]);
  const countLabel = (t: OrderTab): string => {
    if (t === "open" && openCount !== null) return String(openCount);
    const n = Object.values(orders).filter((o) => orderTab(o.status) === t).length;
    const exact = feedComplete || (tabs[t].loaded && tabs[t].cursor === null);
    return exact ? String(n) : n ? `${n}+` : "";
  };

  const logout = async () => {
    setLoggingOut(true);
    await api("POST", "/api/doi-tac/logout", {});
    try {
      sessionStorage.removeItem("ei.partnerOpenCount");
    } catch {
      /* private mode */
    }
    window.location.href = "/doi-tac";
  };

  const st = tabs[tab];
  const empty = !list.length && (st.loaded || feedComplete) && !st.loading;

  return (
    <main className="bk-page">
      <div className="bk-wrap">
        <div className="bk-orders-head">
          <div>
            <h1 className="bk-title">Đơn của tôi</h1>
            <p className="bk-sub">
              Đối tác: <b>{name}</b>
            </p>
          </div>
          <div className="bk-orders-actions">
            <Link className="bk-btn bk-btn-primary" href="/dat-phong">
              ＋ Đặt phòng mới
            </Link>
            {incomeUrl ? (
              <a className="bk-btn bk-btn-outline" href={incomeUrl} target="_blank" rel="noopener noreferrer">
                Thu nhập ↗
              </a>
            ) : null}
            <button type="button" className="bk-link" onClick={logout} disabled={loggingOut}>
              Đăng xuất
            </button>
          </div>
        </div>

        <div className="bk-tabs bk-orders-tabs" role="tablist" aria-label="Lọc yêu cầu">
          {ORDER_TABS.map((t) => (
            <button key={t.key} type="button" role="tab" className="bk-tab" aria-selected={tab === t.key} onClick={() => showTab(t.key)}>
              {t.label}
              {countLabel(t.key) ? <b>{countLabel(t.key)}</b> : null}
            </button>
          ))}
        </div>

        <div className="bk-orders-layout" data-detail={!!selected}>
          <div>
            {error ? (
              <div className="bk-banner bk-banner-danger" role="alert">
                <span>{error}</span>
                <button type="button" className="bk-link" onClick={() => void poll()}>
                  Thử lại
                </button>
              </div>
            ) : null}
            <div className="bk-orders" role="tabpanel">
              {list.map((o) => (
                <OrderCard
                  key={o.id}
                  order={o}
                  isNew={!!seen[o.id] && seen[o.id] !== o.status && selected !== o.id}
                  current={selected === o.id}
                  onOpen={() => {
                    markSeen(o);
                    select(o.id);
                  }}
                />
              ))}
            </div>
            {empty ? (
              <div className="bk-empty">
                {tab === "open" ? "Không có yêu cầu nào đang chờ." : tab === "created" ? "Chưa có đơn nào được tạo." : "Chưa có yêu cầu nào đã đóng."}
                <div style={{ marginTop: 12 }}>
                  <Link className="bk-btn bk-btn-outline" href="/dat-phong">
                    ＋ Đặt phòng mới
                  </Link>
                </div>
              </div>
            ) : null}
            {!list.length && !empty && !error ? <p className="bk-empty">Đang tải…</p> : null}
            {st.cursor ? (
              <button type="button" className="bk-btn bk-btn-outline bk-btn-block" style={{ marginTop: 12 }} onClick={() => void loadTab(tab, true)} disabled={st.loading}>
                {st.loading ? "Đang tải…" : "Tải thêm"}
              </button>
            ) : null}
          </div>
          {selected ? (
            <>
              <div className="bk-scrim" onClick={() => select(null)} aria-hidden />
              <OrderDetail
                key={selected}
                id={selected}
                summary={orders[selected] ?? null}
                onClose={closeDetail}
                onChanged={onDetailChanged}
                onGone={gone}
                say={setToast}
              />
            </>
          ) : null}
        </div>
      </div>

      {notice ? (
        <div className="bk-live-banner" role="status" aria-live="polite">
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => {
              select(notice.id);
              setNotice(null);
            }}
          >
            Xem
          </button>
          <button type="button" onClick={() => setNotice(null)} aria-label="Đóng">
            ✕
          </button>
        </div>
      ) : null}
      {toast ? (
        <div className="bk-toast" role="status">
          {toast}
        </div>
      ) : null}
    </main>
  );
}

// ── card ───────────────────────────────────────────────────────────────────────────────────────

function StayLines({ order: o }: { order: Order }) {
  if (o.isSplit && o.segments.length > 1) {
    return (
      <>
        <div className="bk-small bk-muted">Ghép {o.segments.length} phòng</div>
        {o.segments.map((s) => (
          <div key={s.index} className="bk-order-line">
            <span>{s.room.name}</span>
            <span className="bk-muted">
              {whenOf(s.checkinAt)} → {whenOf(s.checkoutAt)}
            </span>
          </div>
        ))}
      </>
    );
  }
  return (
    <div className="bk-order-line">
      <span>{o.segments.map((s) => s.room.name).join(", ") || "—"}</span>
      <span className="bk-muted">
        {whenOf(o.checkinAt)} → {whenOf(o.checkoutAt)}
      </span>
    </div>
  );
}

function CommissionLine({ order: o }: { order: Order }) {
  const state = commissionState(o);
  return (
    <div className="bk-order-line">
      <span>Hoa hồng</span>
      <span>
        <span className={state === "void" ? "bk-commission-void" : undefined}>{vnd(commissionAmount(o))}</span> <span className="bk-small bk-muted">({COMMISSION_LABEL[state]})</span>
      </span>
    </div>
  );
}

function StatusBadge({ status }: { status: OrderStatus }) {
  const b = STATUS_BADGE[status];
  return (
    <span className="bk-status" data-tone={b.tone}>
      {b.label}
    </span>
  );
}

function OrderCard({ order: o, isNew, current, onOpen }: { order: Order; isNew: boolean; current: boolean; onOpen: () => void }) {
  const hold = o.status === "pending" || o.status === "reviewing" ? holdLine(o.hold) : null;
  return (
    <button type="button" className="bk-order" onClick={onOpen} aria-current={current}>
      {isNew ? <span className="bk-new-dot">mới</span> : null}
      <div className="bk-row" style={{ gap: 10, flexWrap: "wrap", paddingRight: isNew ? 40 : 0 }}>
        <span className="bk-order-ref">{o.ref}</span>
        <StatusBadge status={o.status} />
      </div>
      <StayLines order={o} />
      <div className="bk-order-line">
        <span>Khách</span>
        <span>{o.guest.name}</span>
      </div>
      <div className="bk-order-line">
        <span>Tổng khách trả</span>
        <span className="bk-strong">{vnd(o.pricing.guestTotal)}</span>
      </div>
      <CommissionLine order={o} />
      <div className="bk-order-meta">
        <span className={hold?.active ? "bk-hold-on" : undefined}>{hold?.text ?? (o.status === "approved" && o.bookingIds.length ? o.bookingIds.join(", ") : "")}</span>
        <span>Gửi {whenOf(o.createdAt)}</span>
      </div>
    </button>
  );
}

// ── detail panel ───────────────────────────────────────────────────────────────────────────────

const fetchDetail = (id: string) => api<{ request: Order | null }>("GET", `/api/doi-tac/requests/${encodeURIComponent(id)}`);

function OrderDetail({
  id,
  summary,
  onClose,
  onChanged,
  onGone,
  say,
}: {
  id: string;
  summary: Order | null;
  onClose: () => void;
  onChanged: (o: Order) => void;
  onGone: () => void;
  say: (t: string) => void;
}) {
  const [detail, setDetail] = useState<Order | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  // one Idempotency-Key per user action, reused on retry
  const keyRef = useRef<string | null>(null);

  const apply = useCallback(
    (r: ApiResult<{ request: Order | null }>) => {
      if (r.status === 401) return onGone();
      if (r.ok && r.data?.request) {
        setDetail(r.data.request);
        setFailed(null);
        onChanged(r.data.request);
      } else setFailed(r.status === 404 ? "Không tìm thấy yêu cầu này." : (r.error?.message ?? "Chưa tải được, bạn thử lại nhé."));
    },
    [onChanged, onGone],
  );
  const load = useCallback(() => fetchDetail(id).then(apply), [id, apply]);

  // (re)load on open and whenever the poll sees the request move (version / updatedAt differ)
  const sig = summary ? `${summary.version}|${summary.updatedAt}` : "";
  useEffect(() => {
    let alive = true;
    fetchDetail(id).then((r) => {
      if (alive) apply(r);
    });
    return () => {
      alive = false;
    };
  }, [id, sig, apply]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const o = detail ?? summary;
  const cancel = async () => {
    if (!o || busy) return;
    setBusy(true);
    keyRef.current ??= `ptn-cancel-${newNonce()}`;
    const r = await api<{ request: Order | null }>("POST", `/api/doi-tac/requests/${encodeURIComponent(o.id)}/cancel`, { expectedVersion: o.version }, { "Idempotency-Key": keyRef.current });
    setBusy(false);
    if (r.status === 401) return onGone();
    if (r.ok) {
      keyRef.current = null;
      setConfirm(false);
      say("Đã huỷ yêu cầu — phòng đã được trả lại.");
      if (r.data?.request) {
        setDetail(r.data.request);
        onChanged(r.data.request);
      } else void load();
      return;
    }
    if (r.status === 409) {
      keyRef.current = null;
      setConfirm(false);
      say("Yêu cầu vừa thay đổi — đã tải trạng thái mới.");
      void load();
      return;
    }
    say(r.error?.message ?? "Chưa huỷ được, bạn thử lại nhé.");
  };

  const open = o?.status === "pending" || o?.status === "reviewing";
  const hold = o && open ? holdLine(o.hold) : null;
  const changes = o ? ownerChanges(o) : [];
  const state = o ? commissionState(o) : null;

  return (
    <aside className="bk-panel" role="dialog" aria-modal="false" aria-label={o ? `Yêu cầu ${o.ref}` : "Chi tiết yêu cầu"}>
      <div className="bk-panel-head">
        <div className="bk-row" style={{ gap: 10, flexWrap: "wrap" }}>
          <span className="bk-order-ref">{o?.ref ?? "Yêu cầu"}</span>
          {o ? <StatusBadge status={o.status} /> : null}
        </div>
        <button type="button" className="bk-btn bk-btn-ghost" onClick={onClose} aria-label="Đóng">
          ✕
        </button>
      </div>
      {!o ? (
        failed ? (
          <div className="bk-banner bk-banner-danger" role="alert">
            <span>{failed}</span>
            <button type="button" className="bk-link" onClick={() => void load()}>
              Thử lại
            </button>
          </div>
        ) : (
          <p className="bk-empty">Đang tải…</p>
        )
      ) : (
        <>
          <section>
            <div className="bk-section-label">Trạng thái</div>
            <ol className="bk-steps-v">
              {orderTimeline(o).map((s, i) => (
                <li key={i} data-state={s.state}>
                  <span>{s.label}</span>
                  {s.at ? <time dateTime={s.at}>{whenOf(s.at)}</time> : <span />}
                </li>
              ))}
            </ol>
            {hold ? (
              <p className={`bk-small${hold.active ? " bk-hold-on" : " bk-muted"}`} style={{ marginTop: 8 }}>
                {hold.text}
              </p>
            ) : null}
            {open ? <p className="bk-small bk-muted" style={{ marginTop: 4 }}>Hết hạn duyệt lúc {timeOf(o.expiresAt)} — sau đó yêu cầu tự đóng.</p> : null}
          </section>

          {changes.length ? (
            <section>
              <div className="bk-banner bk-banner-warn">
                <span>
                  <b>Chủ nhà đã chỉnh:</b> {changes.join(" · ")}
                </span>
              </div>
            </section>
          ) : null}

          <section>
            <div className="bk-section-label">Lưu trú</div>
            <StayLines order={o} />
            <div className="bk-order-line">
              <span>Khách</span>
              <span>
                {o.guest.name} · {o.numGuests} người
              </span>
            </div>
            {o.note ? (
              <div className="bk-order-line">
                <span>Ghi chú</span>
                <span>{o.note}</span>
              </div>
            ) : null}
          </section>

          {o.bookings?.length ? (
            <section>
              <div className="bk-section-label">Đơn đã tạo</div>
              <ul className="bk-plan-segs">
                {o.bookings.map((b) => (
                  <li key={b.id} style={{ flexDirection: "column", gap: 2 }}>
                    <span className="bk-between">
                      <b>{b.id}</b>
                      <span className="bk-tag">{bookingStatusLabel(b.status)}</span>
                    </span>
                    <span className="bk-small">
                      {b.roomName ?? b.roomNumber ?? ""} · {whenOf(b.checkinAt)} → {whenOf(b.checkoutAt)}
                    </span>
                    <span className="bk-small bk-muted">
                      {vnd(b.totalPrice)} · Hoa hồng {vnd(b.commission)} ({COMMISSION_LABEL[b.commissionStatus]})
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : o.status === "approved" && o.bookingIds.length ? (
            <section>
              <div className="bk-section-label">Đơn đã tạo</div>
              <p className="bk-small">{o.bookingIds.join(", ")}</p>
            </section>
          ) : null}

          <section>
            <div className="bk-amounts" style={{ marginTop: 0 }}>
              <div className="bk-between">
                <span>Giá web</span>
                <span>{vnd(o.pricing.listPrice)}</span>
              </div>
              {(o.pricing.serviceFee ?? 0) > 0 ? (
                <div className="bk-between">
                  <span>Phí dịch vụ</span>
                  <span>{vnd(o.pricing.serviceFee ?? 0)}</span>
                </div>
              ) : null}
              <div className="bk-between" data-kind="total">
                <span>Tổng khách trả</span>
                <span>{vnd(o.pricing.guestTotal)}</span>
              </div>
              <div className="bk-between" data-kind="commission">
                <span>Hoa hồng ({Number((o.pricing.commissionBps / 100).toFixed(2)).toString().replace(".", ",")}%)</span>
                <span>
                  <span className={state === "void" ? "bk-commission-void" : undefined}>{vnd(commissionAmount(o))}</span> · {state ? COMMISSION_LABEL[state] : ""}
                </span>
              </div>
            </div>
            <p className="bk-help bk-small bk-muted" style={{ marginTop: 6 }}>
              Khách thanh toán trực tiếp cho khách sạn. Gửi {whenOf(o.createdAt)}.
            </p>
          </section>

          <section style={{ display: "grid", gap: 8 }}>
            {open ? (
              confirm ? (
                <div className="bk-confirm" role="group" aria-label="Xác nhận huỷ yêu cầu">
                  <p className="bk-small">Huỷ yêu cầu {o.ref}? Phòng đang giữ sẽ được trả lại.</p>
                  <button type="button" className="bk-btn bk-btn-danger bk-btn-block" onClick={cancel} disabled={busy}>
                    {busy ? "Đang huỷ…" : "Huỷ yêu cầu"}
                  </button>
                  <button type="button" className="bk-btn bk-btn-ghost bk-btn-block" onClick={() => setConfirm(false)} disabled={busy}>
                    Giữ yêu cầu
                  </button>
                </div>
              ) : (
                <button type="button" className="bk-btn bk-btn-outline bk-btn-block" onClick={() => setConfirm(true)}>
                  Huỷ yêu cầu
                </button>
              )
            ) : null}
            {o.status === "rejected" || o.status === "expired" ? (
              <Link className="bk-btn bk-btn-primary bk-btn-block" href={searchHref(o)}>
                Đặt lại
              </Link>
            ) : (
              <Link className="bk-btn bk-btn-ghost bk-btn-block" href="/dat-phong">
                ＋ Đặt phòng mới
              </Link>
            )}
          </section>
        </>
      )}
    </aside>
  );
}
