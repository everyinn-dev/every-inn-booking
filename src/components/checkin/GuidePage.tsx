"use client";
/**
 * CI-2 — the guest check-in guide, one renderer for /nhan-phong/<key> and /checkin. Blocks in the order the guest
 * follows: header + countdown → action chips → codes + door steps → way in → videos → check-in/out pictures → wifi →
 * house rules → help (early check-in / luggage shown as info, then Messenger / Instagram / Zalo) → hotline. Codes only come from the server, on time.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { dayOf, timeOf, whenOf } from "@/shared/booking-kit/format";
import type { CheckinCodeView, CheckinGuidePage, CheckinKeyPageData } from "@/shared/booking-kit/types";
import { copyText } from "@/lib/booking/client";
import { countdownText, formatDoorCode, nextReveal, REQUEST_KIND_LABEL, requestStatusText } from "@/lib/booking/checkinGuide";

type Img = { src: string; alt: string };

export function useToast() {
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);
  const node = toast ? (
    <div className="bk-toast" role="status">
      {toast}
    </div>
  ) : null;
  return { show: setToast, node };
}

export default function GuidePage({
  page,
  onRefresh,
  poll = true,
}: {
  page: CheckinGuidePage | CheckinKeyPageData;
  /** refetch the page data (a code's time passed, tab back in view, after a request) */
  onRefresh: () => void | Promise<void>;
  /** /nhan-phong passes its key (kept for callers; the help block no longer sends requests) */
  checkinKey?: string;
  /** refetch every minute while the tab is visible (off for /checkin: each lookup re-checks the phone) */
  poll?: boolean;
}) {
  const toast = useToast();
  const [now, setNow] = useState(() => Date.now());
  const [lightbox, setLightbox] = useState<{ images: Img[]; index: number } | null>(null);
  const copy = async (label: string, v: string) => toast.show((await copyText(v)) ? `Đã copy ${label}` : "Không copy được, bạn giữ lâu để copy nhé");

  // clock for the countdown; refetch when a hidden code's time passes, and every minute while visible
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(tick);
  }, []);
  const due = nextReveal(page, now);
  const refreshRef = useRef(onRefresh);
  useEffect(() => {
    refreshRef.current = onRefresh;
  }, [onRefresh]);
  useEffect(() => {
    if (!due) return;
    const wait = Math.max(1_000, due.atMs - Date.now() + 2_000);
    if (wait > 2_147_000_000) return;
    const t = setTimeout(() => void refreshRef.current(), wait);
    return () => clearTimeout(t);
  }, [due?.atMs, due]);
  useEffect(() => {
    if (!poll) return;
    let t: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (t || document.visibilityState !== "visible") return;
      t = setInterval(() => void refreshRef.current(), 60_000);
    };
    const stop = () => {
      if (t) clearInterval(t);
      t = null;
    };
    const onVis = () => {
      if (document.visibilityState === "visible") {
        void refreshRef.current();
        start();
      } else stop();
    };
    start();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [poll]);

  const b = page.booking;
  const c = page.contacts;
  const keyPage = "requestsEnabled" in page ? page : null;
  const countdown = countdownText(page, now);
  const guideImages: Img[] = [
    page.checkinImageUrl ? { src: page.checkinImageUrl, alt: "Ảnh hướng dẫn nhận phòng" } : null,
    page.checkoutImageUrl ? { src: page.checkoutImageUrl, alt: "Ảnh hướng dẫn trả phòng" } : null,
  ].filter((x): x is Img => !!x);
  const allImages: Img[] = [
    ...(page.facadeImageUrl ? [{ src: page.facadeImageUrl, alt: `Mặt tiền Every Inn ${page.branch.name}` }] : []),
    ...guideImages,
    ...(page.rulesImageUrl ? [{ src: page.rulesImageUrl, alt: "Nội quy Every Inn" }] : []),
  ];
  const openImage = (src: string) => setLightbox({ images: allImages, index: Math.max(0, allImages.findIndex((i) => i.src === src)) });

  // owner 2026-12-15: chat chips live in "Cần hỗ trợ?" (Messenger → Instagram → Zalo); the call button is the hotline
  // below and the way there is the small "Chỉ đường" next to the branch name
  const chips = [
    c.messengerUrl ? { href: c.messengerUrl, label: "💬 Messenger" } : null,
    c.instagramUrl ? { href: c.instagramUrl, label: "📷 Instagram" } : null,
    c.zaloUrl ? { href: c.zaloUrl, label: "💬 Zalo" } : null,
  ].filter((x): x is { href: string; label: string } => !!x);

  return (
    <main className="bk-page ci-page">
      <div className="bk-wrap" style={{ maxWidth: 640 }}>
        {/* 1. header */}
        <header className="bk-card ci-hero">
          <p className="ci-hello">Chào {b.guestFirstName ?? "bạn"} 👋</p>
          <div className="ci-title-row">
            <h1 className="bk-title">Every Inn {page.branch.name}</h1>
            {page.branch.mapsUrl ? (
              <a className="ci-map-btn" href={page.branch.mapsUrl} target="_blank" rel="noopener noreferrer">
                📍 Chỉ đường
              </a>
            ) : null}
          </div>
          {page.branch.address ? <p className="ci-address">{page.branch.address}</p> : null}
          <p className="bk-sub">
            {b.roomLabel}
            {b.floorLabel ? ` · ${b.floorLabel}` : ""}
          </p>
          <div className="bk-times">
            <div className="bk-time">
              <span>Nhận phòng</span>
              <strong>{timeOf(b.checkinAt)}</strong>
              <span>{dayOf(b.checkinAt)}</span>
            </div>
            <div className="bk-time">
              <span>Trả phòng</span>
              <strong>{timeOf(b.checkoutAt)}</strong>
              <span>{dayOf(b.checkoutAt)}</span>
            </div>
          </div>
          {countdown ? <div className="bk-banner bk-banner-info ci-countdown">⏳ {countdown}</div> : null}
        </header>

        {/* 3. codes + door steps */}
        <section className="bk-card" aria-labelledby="ci-codes">
          <h2 id="ci-codes" className="ci-h2">
            🔑 Mã của bạn
          </h2>
          <div className="bk-codes">
            <CodeTile label="Mã cổng" v={page.codes.gate} onCopy={(v) => copy("mã cổng", v)} />
            <CodeTile label={`Mã phòng ${b.roomNumber}`} v={page.codes.room} onCopy={(v) => copy("mã phòng", v)} privateNote />
          </div>
          {page.steps.length ? (
            <ol className="ci-steps">
              {page.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          ) : null}
          {page.roomNote ? <div className="bk-banner bk-banner-warn ci-roomnote">📌 {page.roomNote}</div> : null}
        </section>

        {/* 4. way in */}
        <section className="bk-card" aria-labelledby="ci-way">
          <h2 id="ci-way" className="ci-h2">
            📍 Đường đến
          </h2>
          {page.branch.address ? <p className="bk-strong">{page.branch.address}</p> : null}
          {page.branch.mapsUrl ? (
            <a className="bk-btn bk-btn-primary bk-btn-block" style={{ marginTop: 10 }} href={page.branch.mapsUrl} target="_blank" rel="noopener noreferrer">
              Mở Google Maps
            </a>
          ) : null}
          {page.arrivalText ? <p className="bk-guide-text" style={{ marginTop: 12 }}>{page.arrivalText}</p> : null}
          {page.facadeImageUrl ? (
            <button type="button" className="ci-img" onClick={() => openImage(page.facadeImageUrl!)} aria-label="Xem lớn ảnh mặt tiền">
              <img src={page.facadeImageUrl} alt={`Mặt tiền Every Inn ${page.branch.name}`} loading="lazy" />
              <span>Mặt tiền nhà · chạm để phóng to</span>
            </button>
          ) : null}
          {/* owner 2026-12-15: how to book the taxi is the highlighted box, the "taxi dropped you nearby" tip is plain text after it */}
          {page.taxi.text ? (
            <div className="bk-banner bk-banner-warn ci-tip ci-taxi">
              <p>🚕 {page.taxi.text}</p>
              {page.taxi.address ? (
                <button type="button" className="bk-btn bk-btn-outline bk-btn-block" style={{ marginTop: 8 }} onClick={() => copy("địa chỉ đặt xe", page.taxi.address!)}>
                  Copy địa chỉ đặt xe
                </button>
              ) : null}
            </div>
          ) : null}
          {page.walkingTip ? <p className="bk-guide-text" style={{ marginTop: 12 }}>🚶 {page.walkingTip}</p> : null}
        </section>

        {/* 5. videos */}
        {page.videos.length ? (
          <section className="bk-card" aria-labelledby="ci-videos">
            <h2 id="ci-videos" className="ci-h2">
              🎬 Video hướng dẫn
            </h2>
            <div className="ci-videos">
              {page.videos.map((v) => (
                <VideoCard key={v.url} url={v.url} poster={v.posterUrl} caption={v.caption} />
              ))}
            </div>
          </section>
        ) : null}

        {/* 6. check-in / check-out pictures */}
        {guideImages.length ? (
          <section className="bk-card" aria-labelledby="ci-imgs">
            <h2 id="ci-imgs" className="ci-h2">
              🪪 Ảnh hướng dẫn
            </h2>
            <div className="bk-guide-imgs">
              {guideImages.map((im) => (
                <figure key={im.src}>
                  <button type="button" onClick={() => openImage(im.src)} aria-label={`Xem lớn: ${im.alt}`}>
                    <img src={im.src} alt={im.alt} loading="lazy" />
                  </button>
                  <figcaption>{im.alt.replace("Ảnh hướng dẫn ", "").replace(/^./, (x) => x.toUpperCase())} · chạm để phóng to</figcaption>
                </figure>
              ))}
            </div>
          </section>
        ) : null}

        {/* 7. wifi */}
        {page.wifi.name || page.wifi.password ? (
          <section className="bk-card" aria-labelledby="ci-wifi">
            <h2 id="ci-wifi" className="ci-h2">
              🛜 Wifi
            </h2>
            <div className="ci-wifi">
              {page.wifi.name ? (
                <button type="button" className="ci-wifi-row" onClick={() => copy("tên wifi", page.wifi.name!)}>
                  <span>Tên</span>
                  <strong>{page.wifi.name}</strong>
                </button>
              ) : null}
              {page.wifi.password ? (
                <button type="button" className="ci-wifi-row" onClick={() => copy("mật khẩu wifi", page.wifi.password!)}>
                  <span>Mật khẩu</span>
                  <strong>{page.wifi.password}</strong>
                  <small>Chạm để copy</small>
                </button>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* 8. house rules */}
        {page.notes.length || page.rulesImageUrl ? (
          <section className="bk-card">
            {/* owner 2026-12-15: always open, one tinted row per rule, rules picture last */}
            <div className="ci-rules">
              <h2 className="ci-h2">📋 Lưu ý & nội quy</h2>
              {page.notes.length ? (
                <ul className="ci-notes">
                  {page.notes.map((n, i) => {
                    const r = noteParts(n, i);
                    return (
                      <li key={i} className="ci-note" style={{ "--ci-note": r.color } as React.CSSProperties}>
                        <span className="ci-note-icon" aria-hidden>
                          {r.icon}
                        </span>
                        <span>
                          {r.title ? <b>{r.title}</b> : null}
                          {r.title ? " " : null}
                          {r.text}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
              {page.rulesImageUrl ? (
                <button type="button" className="ci-img" onClick={() => openImage(page.rulesImageUrl!)} aria-label="Xem lớn ảnh nội quy">
                  <img src={page.rulesImageUrl} alt="Nội quy Every Inn" loading="lazy" />
                  <span>Nội quy · chạm để phóng to</span>
                </button>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* 9. help — info only (owner 2026-12-15), then the chat chips */}
        {chips.length || keyPage?.request ? (
          <section className="bk-card" aria-labelledby="ci-help">
            <h2 id="ci-help" className="ci-h2">
              🙋 Cần hỗ trợ?
            </h2>
            {keyPage?.request ? (
              <div className={`bk-banner ${keyPage.request.status === "declined" ? "bk-banner-warn" : keyPage.request.status === "open" ? "bk-banner-info" : "bk-banner-success"}`}>
                <span>
                  <b>{REQUEST_KIND_LABEL[keyPage.request.kind]}:</b> {requestStatusText(keyPage.request.status)}
                </span>
              </div>
            ) : (
              <p className="bk-sub">Bạn muốn check-in sớm hoặc đến sớm gửi đồ? Nhắn Home, Home kiểm tra lịch phòng rồi hỗ trợ bạn nhé.</p>
            )}
            <div className="ci-help-items" aria-hidden>
              <span className="ci-help-item">⏰ Check-in sớm</span>
              <span className="ci-help-item">🧳 Đến sớm gửi đồ</span>
            </div>
            {chips.length ? (
              <nav className="ci-actions ci-actions-help" aria-label="Nhắn Home">
                {chips.map((x) => (
                  <a key={x.label} className="ci-chip" href={x.href} target="_blank" rel="noopener noreferrer">
                    {x.label}
                  </a>
                ))}
              </nav>
            ) : null}
          </section>
        ) : null}

        {/* 10. hotline */}
        {c.hotline && c.hotlineTel ? (
          <a className="ci-hotline" href={c.hotlineTel}>
            <span>Cần gấp? Gọi Home</span>
            <strong>📞 {c.hotline}</strong>
          </a>
        ) : null}
        <button type="button" className="bk-btn bk-btn-ghost bk-btn-block" onClick={() => void onRefresh()}>
          Tải lại
        </button>
      </div>

      {lightbox ? <Lightbox images={lightbox.images} start={lightbox.index} onClose={() => setLightbox(null)} /> : null}
      {toast.node}
    </main>
  );
}

const NOTE_COLORS: Record<string, string> = {
  "🔒": "#e11d48",
  "📌": "#e11d48",
  "💳": "#d97706",
  "🔥": "#ea580c",
  "🤫": "#7c3aed",
  "🌿": "#059669",
  "⏰": "#0284c7",
  "📋": "#475569",
};
const NOTE_FALLBACK = ["#e11d48", "#d97706", "#ea580c", "#7c3aed", "#059669", "#0284c7", "#475569"];

/** "🔒 Khoá cổng: text" → icon, bold title, text, accent colour (older free-text notes still render). */
export function noteParts(note: string, i: number): { icon: string; title: string | null; text: string; color: string } {
  const m = /^(\p{Extended_Pictographic}\uFE0F?)\s*/u.exec(note);
  const icon = m ? m[1]! : "•";
  const rest = m ? note.slice(m[0].length) : note;
  const c = rest.indexOf(":");
  const title = c > 0 && c <= 28 ? rest.slice(0, c + 1) : null;
  const text = title ? rest.slice(c + 1).trim() : rest;
  return { icon, title, text, color: NOTE_COLORS[icon] ?? NOTE_FALLBACK[i % NOTE_FALLBACK.length]! };
}

function CodeTile({ label, v, onCopy, privateNote }: { label: string; v: CheckinCodeView; onCopy: (code: string) => void; privateNote?: boolean }) {
  if (v.visible && v.code) {
    const displayCode = formatDoorCode(v.code);
    return (
      <button type="button" className="bk-code" onClick={() => onCopy(displayCode)}>
        <span>{label}</span>
        <strong>{displayCode}</strong>
        <small>Chạm để copy</small>
      </button>
    );
  }
  return (
    <div className="bk-code" data-locked="true">
      <span>{label}</span>
      <strong aria-hidden>🔒</strong>
      <small>{v.missing ? "Home đang cập nhật mã, bạn tải lại sau ít phút" : `Hiện lúc ${whenOf(v.visibleFrom)}`}</small>
      {privateNote && !v.missing ? <em className="ci-private">Mã phòng bảo mật riêng cho từng khách, sẽ hiện đúng giờ.</em> : null}
    </div>
  );
}

function VideoCard({ url, poster, caption }: { url: string; poster: string | null; caption: string }) {
  const [on, setOn] = useState(false);
  return (
    <figure className={on ? "ci-video ci-video-on" : "ci-video"}>
      {on ? (
        <video className="bk-video" src={url} poster={poster ?? undefined} controls playsInline autoPlay preload="none" />
      ) : (
        <button type="button" className="ci-video-poster" onClick={() => setOn(true)} aria-label={`Phát video: ${caption}`}>
          {poster ? <img src={poster} alt="" loading="lazy" /> : null}
          <span className="ci-play" aria-hidden>
            ▶
          </span>
        </button>
      )}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/** Full-screen image viewer: pinch / double-tap / wheel zoom, drag when zoomed, swipe or ←/→ between images, Esc. */
function Lightbox({ images, start, onClose }: { images: Img[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; scale: number; x: number; y: number; px: number; py: number; t: number } | null>(null);
  const lastTap = useRef(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const go = useCallback(
    (d: number) => {
      setI((x) => (x + d + images.length) % images.length);
      setScale(1);
      setPos({ x: 0, y: 0 });
    },
    [images.length],
  );

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Tab") {
        const f = dialogRef.current?.querySelectorAll<HTMLElement>("button");
        if (!f?.length) return;
        const first = f[0]!;
        const last = f[f.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [go, onClose]);

  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setDragging(true);
    const ps = [...pointers.current.values()];
    const dist = ps.length === 2 ? Math.hypot(ps[0]!.x - ps[1]!.x, ps[0]!.y - ps[1]!.y) : 0;
    gesture.current = { dist, scale, x: pos.x, y: pos.y, px: e.clientX, py: e.clientY, t: Date.now() };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const ps = [...pointers.current.values()];
    const g = gesture.current;
    if (ps.length === 2 && g.dist) {
      const d = Math.hypot(ps[0]!.x - ps[1]!.x, ps[0]!.y - ps[1]!.y);
      setScale(Math.min(5, Math.max(1, (g.scale * d) / g.dist)));
    } else if (ps.length === 1 && scale > 1) {
      setPos({ x: g.x + e.clientX - g.px, y: g.y + e.clientY - g.py });
    }
  };
  const onUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    const single = pointers.current.size === 1;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) setDragging(false);
    if (!g || !single) return;
    const dx = e.clientX - g.px;
    const dy = e.clientY - g.py;
    if (scale === 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) && images.length > 1) {
      go(dx < 0 ? 1 : -1);
      return;
    }
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
      const t = Date.now();
      if (t - lastTap.current < 300) {
        setScale((s) => (s > 1 ? 1 : 2.5));
        setPos({ x: 0, y: 0 });
        lastTap.current = 0;
      } else lastTap.current = t;
    }
    if (scale <= 1) setPos({ x: 0, y: 0 });
  };
  const onWheel = (e: React.WheelEvent) => {
    setScale((s) => Math.min(5, Math.max(1, s * (e.deltaY < 0 ? 1.15 : 1 / 1.15))));
  };

  const img = images[i]!;
  return (
    <div className="bk-lightbox ci-lightbox" role="dialog" aria-modal="true" aria-label={img.alt} ref={dialogRef}>
      <div className="ci-lb-bar">
        <span>
          {i + 1}/{images.length}
        </span>
        <button type="button" ref={closeRef} className="ci-lb-btn" onClick={onClose} aria-label="Đóng">
          ✕
        </button>
      </div>
      <div className="ci-lb-stage" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel}>
        <img
          src={img.src}
          alt={img.alt}
          draggable={false}
          style={{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})`, transition: dragging ? "none" : "transform .15s ease-out" }}
        />
      </div>
      {images.length > 1 ? (
        <div className="ci-lb-nav">
          <button type="button" className="ci-lb-btn" onClick={() => go(-1)} aria-label="Ảnh trước">
            ‹
          </button>
          <span className="ci-lb-hint">Chụm hoặc chạm 2 lần để phóng to</span>
          <button type="button" className="ci-lb-btn" onClick={() => go(1)} aria-label="Ảnh sau">
            ›
          </button>
        </div>
      ) : (
        <p className="ci-lb-hint">Chụm hoặc chạm 2 lần để phóng to</p>
      )}
    </div>
  );
}
