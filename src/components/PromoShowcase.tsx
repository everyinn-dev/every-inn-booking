"use client";
/**
 * PC-3 / MKT-3b: the promotion cards ("Chiến dịch") — everything comes from Booking Core (storefront.campaigns):
 *  - Default Vietnamese (`locale === 'vi'`): full campaigns & Core-generated Vietnamese terms;
 *  - Non-Vietnamese (`locale !== 'vi'`, e.g. `/en`, `/ko`, `/ja`): filtered strictly to Daily Stay (`dayuse`) promotions,
 *    using Admin's `translations[locale]` (`title` + `lines`) or auto-generated dayuse lines.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { PublicPromotion, StorefrontCampaign } from '@/shared/booking-kit/types';
import { DEFAULT_LOCALE, isDayStayOnlyLocale } from '@/i18n/locales';
import { getDictionary } from '@/i18n/dictionaries';
import { filterAndLocalizeCampaigns } from '@/lib/promoI18n';
import { CampaignTermsDialog } from './PromoDetailDialog';

const fmtDM = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;
const endOf = (ymd: string) => new Date(ymd + 'T23:59:59+07:00');

export function daysLeft(endsOn: string | null, now: Date | null): number | null {
  if (!endsOn || !now) return null;
  const ms = endOf(endsOn).getTime() - now.getTime();
  return ms < 0 ? null : Math.ceil(ms / 86_400_000);
}

function Countdown({ n, locale }: { n: number | null; locale: string }) {
  if (n === null) return null;
  const dict = getDictionary(locale);
  return <span className={`promo-left ${n <= 7 ? 'is-urgent' : ''}`}>{n === 1 ? dict.promos.lastDay : dict.promos.daysLeft(n)}</span>;
}

export default function PromoShowcase({
  campaigns,
  publicPromotions,
  section = false,
  webBooking = false,
  locale = DEFAULT_LOCALE,
}: {
  campaigns: StorefrontCampaign[];
  publicPromotions?: PublicPromotion[];
  section?: boolean;
  webBooking?: boolean;
  locale?: string;
}) {
  const dict = getDictionary(locale);
  const dayOnly = isDayStayOnlyLocale(locale);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  const [open, setOpen] = useState<{ c: StorefrontCampaign; trigger: HTMLElement | null } | null>(null);
  const close = useCallback(() => setOpen(null), []);

  const effectiveCampaigns = useMemo(
    () => (dayOnly ? filterAndLocalizeCampaigns(campaigns, publicPromotions ?? [], locale) : campaigns),
    [campaigns, dayOnly, locale, publicPromotions],
  );

  const vnToday = now ? new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10) : null;
  const upcoming = (c: StorefrontCampaign) => !!(c.startDate && vnToday && c.startDate > vnToday);
  const live = effectiveCampaigns.filter((c) => c.promotions.length > 0 && (!now || !c.endDate || now <= endOf(c.endDate)));
  if (live.length === 0) return null;

  const cards = (
    <div className="promo-showcase" aria-label={dict.promos.sectionHeading}>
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
                        {dict.promos.fromDate} <strong>{fmtDM(c.startDate!)}</strong>{' '}
                      </>
                    )}
                    {c.endDate && (
                      <>
                        {dict.promos.untilDate} <strong>{fmtDM(c.endDate)}</strong>
                      </>
                    )}
                  </span>
                  {upcoming(c) ? <span className="promo-left">{dayOnly ? dict.promos.upcoming : 'Sắp diễn ra'}</span> : <Countdown n={daysLeft(c.endDate, now)} locale={locale} />}
                </p>
              )}
              <button type="button" className="promo-more" aria-haspopup="dialog" onClick={(e) => setOpen({ c, trigger: e.currentTarget })}>
                {dayOnly ? dict.promos.viewTerms : 'Xem điều khoản'}
              </button>
            </div>
          </article>
        );
      })}
      {open && <CampaignTermsDialog campaign={open.c} onClose={close} returnFocus={open.trigger} locale={locale} />}
    </div>
  );
  if (!section) return cards;
  return (
    <section id="uu-dai" className="promo-strip" aria-labelledby="promo-strip-heading">
      <div className="container">
        <h2 id="promo-strip-heading" className="promo-strip-title">{dict.promos.sectionHeading}</h2>
        {cards}
        <p className="promo-strip-note">
          {dayOnly
            ? webBooking
              ? dict.promos.noteWebOn
              : dict.promos.noteWebOff
            : webBooking
              ? 'Ưu đãi được hệ thống tự tính trên giá phòng khi xem, đặt trực tuyến hoặc khi Home báo giá.'
              : 'Giá hệ thống tự tính theo ưu đãi khi xem từng phòng — hãy liên hệ Home để kiểm tra lịch trống và giá chính xác nhé.'}
        </p>
      </div>
    </section>
  );
}
