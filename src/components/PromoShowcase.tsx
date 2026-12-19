"use client";
/**
 * PC-3: the promotion cards ("Chiến dịch") — everything comes from Booking Core (storefront.campaigns):
 *  - title and content lines: written by the owner in Admin;
 *  - sticker ("-15%"), "đến hết …": from the campaign's promotions;
 *  - "Xem điều khoản": the terms Core generates from the same promotions it prices with.
 * No campaign (or Core unreachable) → nothing is shown: the landing never advertises a promotion of its own.
 * Colours/decoration live in CSS variables + `.promo-deco` so a seasonal overlay can restyle it.
 */
import React, { useCallback, useEffect, useState } from 'react';
import type { StorefrontCampaign } from '@/shared/booking-kit/types';
import { CampaignTermsDialog } from './PromoDetailDialog';

/** "2026-12-14" → "14/12" */
const fmtDM = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;
const endOf = (ymd: string) => new Date(ymd + 'T23:59:59+07:00');

/** Whole days left including today (1 = last day), or null when it has no end date / already ended. */
export function daysLeft(endsOn: string | null, now: Date | null): number | null {
  if (!endsOn || !now) return null;
  const ms = endOf(endsOn).getTime() - now.getTime();
  return ms < 0 ? null : Math.ceil(ms / 86_400_000);
}

function Countdown({ n }: { n: number | null }) {
  if (n === null) return null;
  return <span className={`promo-left ${n <= 7 ? 'is-urgent' : ''}`}>{n === 1 ? 'Hôm nay là ngày cuối' : `Còn ${n} ngày`}</span>;
}

/** `webBooking`: guests can book on the web (WEB_BOOKING_ENABLED) — otherwise only the Home's quote applies promotions. */
export default function PromoShowcase({ campaigns, section = false, webBooking = false }: { campaigns: StorefrontCampaign[]; section?: boolean; webBooking?: boolean }) {
  // Computed after mount so server HTML and first client render match (no hydration mismatch).
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  const [open, setOpen] = useState<{ c: StorefrontCampaign; trigger: HTMLElement | null } | null>(null);
  const close = useCallback(() => setOpen(null), []);

  // a campaign whose stays start later (e.g. Tết) says "từ 01/01" instead of counting down (VN date)
  const vnToday = now ? new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10) : null;
  const upcoming = (c: StorefrontCampaign) => !!(c.startDate && vnToday && c.startDate > vnToday);
  const live = campaigns.filter((c) => c.promotions.length > 0 && (!now || !c.endDate || now <= endOf(c.endDate)));
  if (live.length === 0) return null;

  const cards = (
    <div className="promo-showcase" aria-label="Ưu đãi đang diễn ra">
      {live.map((c, i) => {
        const [first, ...rest] = c.lines;
        return (
          <article key={c.id} className={`promo-card ${i % 2 === 0 ? 'promo-card--main' : 'promo-card--deal'}`}>
            {c.headline ? (
              <div className="promo-sticker" aria-hidden="true">
                <b>{c.headline.text}</b>
              </div>
            ) : (
              <div className="promo-deco" aria-hidden="true" />
            )}
            <div className="promo-body">
              <div className="promo-kicker">{c.title}</div>
              {first && <h3 className="promo-title">{first}</h3>}
              {rest.map((l) => (
                <p key={l} className="promo-line">
                  {l}
                </p>
              ))}
              {(c.endDate || upcoming(c)) && (
                <p className="promo-valid">
                  <span>
                    {upcoming(c) && (
                      <>
                        từ <strong>{fmtDM(c.startDate!)}</strong>{' '}
                      </>
                    )}
                    {c.endDate && (
                      <>
                        đến hết <strong>{fmtDM(c.endDate)}</strong>
                      </>
                    )}
                  </span>
                  {upcoming(c) ? <span className="promo-left">Sắp diễn ra</span> : <Countdown n={daysLeft(c.endDate, now)} />}
                </p>
              )}
              <button type="button" className="promo-more" aria-haspopup="dialog" onClick={(e) => setOpen({ c, trigger: e.currentTarget })}>
                Xem điều khoản
              </button>
            </div>
          </article>
        );
      })}
      {open && <CampaignTermsDialog campaign={open.c} onClose={close} returnFocus={open.trigger} />}
    </div>
  );
  if (!section) return cards;
  // Home with per-room prices (no price table): the cards get their own light section above the rooms
  return (
    <section id="uu-dai" className="promo-strip" aria-labelledby="promo-strip-heading">
      <div className="container">
        <h2 id="promo-strip-heading" className="promo-strip-title">Ưu đãi đang diễn ra</h2>
        {cards}
        <p className="promo-strip-note">
          {webBooking
            ? 'Ưu đãi được hệ thống tự tính trên giá phòng khi xem, đặt trực tuyến hoặc khi Home báo giá.'
            : 'Giá hệ thống tự tính theo ưu đãi khi xem từng phòng — hãy liên hệ Home để kiểm tra lịch trống và giá chính xác nhé.'}
        </p>
      </div>
    </section>
  );
}
