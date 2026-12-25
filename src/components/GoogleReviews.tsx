import React from 'react';
import { REVIEWS_BY_BRANCH } from '../data/reviews';
import { DEFAULT_LOCALE, isDayStayOnlyLocale } from '@/i18n/locales';
import { getDictionary } from '@/i18n/dictionaries';

function GoogleG({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5c-.3 1.5-1.1 2.8-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
      <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1C3.4 21.4 7.4 24 12 24z" />
      <path fill="#FBBC05" d="M5.4 14.4c-.2-.7-.4-1.4-.4-2.4s.1-1.7-.4-2.4V6.5H1.4C.5 8.3 0 10.1 0 12s.5 3.7 1.4 5.5l4-3.1z" />
      <path fill="#EA4335" d="M12 4.7c1.7 0 3.3.6 4.5 1.8l3.4-3.4C17.9 1.1 15.2 0 12 0 7.4 0 3.4 2.6 1.4 6.5l4 3.1C6.3 6.8 8.9 4.7 12 4.7z" />
    </svg>
  );
}

const STARS = '★★★★★';

/** 5 stars, each filled proportionally: 4.8 → 4 full + the 5th at 80%. */
function StarMeter({ rating }: { rating: number }) {
  return (
    <div className="gr-meter" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.min(1, Math.max(0, rating - i)) * 100;
        return (
          <span key={i} className="gr-star" style={{ '--fill': `${fill}%` } as React.CSSProperties}>
            ★
          </span>
        );
      })}
    </div>
  );
}

/**
 * Google reviews of one branch (default: Nguyễn Công Hoan, the home page). A branch with no curated reviews yet
 * (Cầm Bá Thước) shows a "chi nhánh mới" card and the Nguyễn Công Hoan reviews under an explicit label.
 */
export default function GoogleReviews({ branchId = 'prop-01', compact = false, locale = DEFAULT_LOCALE }: { branchId?: string; compact?: boolean; locale?: string }) {
  const dayOnly = isDayStayOnlyLocale(locale);
  const dict = getDictionary(locale);
  const own = REVIEWS_BY_BRANCH[branchId] ?? REVIEWS_BY_BRANCH['prop-01']!;
  const isNew = own.reviews.length === 0;
  const shown = isNew ? REVIEWS_BY_BRANCH['prop-01']! : own;
  const { rating, count, url } = own.source;
  const ratingText = rating !== null ? (dayOnly ? rating.toFixed(1) : rating.toFixed(1).replace('.', ',')) : '';
  const headingId = `gr-heading-${branchId}`;
  const localizedBranchName = dayOnly ? (dict.rooms.branchAddresses[branchId]?.name ?? own.branchName) : own.branchName;
  const localizedNote = dayOnly ? dict.rooms.branchAddresses[branchId]?.mapNote : own.note;

  return (
    <section id="reviews" className={`gr-section${compact ? ' is-compact' : ''}`} aria-labelledby={headingId}>
      <div className="container">
        <div className="gr-head">
          <div className="gr-kicker">
            <GoogleG />
            <span>{dayOnly ? dict.reviews.kicker : 'Đánh giá từ Google'}</span>
          </div>
          <h2 id={headingId}>
            {dayOnly
              ? branchId === 'prop-01' && !compact
                ? dict.reviews.homeHeading
                : dict.reviews.branchHeading(localizedBranchName)
              : branchId === 'prop-01' && !compact
                ? 'Khách đã nói gì về Every Inn'
                : `Khách nói gì về ${own.branchName}`}
          </h2>
          {localizedNote && <p className="gr-note">{localizedNote}</p>}
        </div>

        <div className="gr-layout">
          {isNew || rating === null ? (
            <aside className="gr-score gr-score--new" aria-label={dayOnly ? `${localizedBranchName} is a new branch` : `${own.branchName} là chi nhánh mới`}>
              <div className="gr-score-title">{dayOnly ? dict.rooms.newBranchBadge : 'Chi nhánh mới'}</div>
              <p className="gr-new-text">{dayOnly ? `Guest reviews for ${localizedBranchName} are being updated.` : `Đánh giá của khách ở ${own.branchName} đang được cập nhật.`}</p>
              <a className="gr-score-link" href={url} target="_blank" rel="noopener noreferrer">
                {dayOnly ? dict.reviews.viewOnMaps : 'Xem & đánh giá trên Google Maps'}
              </a>
            </aside>
          ) : (
            <aside className="gr-score" aria-label={dayOnly ? `Google rating ${ratingText} out of 5 across ${count} reviews` : `Điểm Google ${ratingText} trên 5 sao, trên ${count} đánh giá`}>
              <div className="gr-score-title">Rating</div>
              <div className="gr-score-num" aria-hidden="true">
                {ratingText}
                <span className="gr-score-max">/5</span>
              </div>
              <StarMeter rating={rating} />
              <div className="gr-score-count" aria-hidden="true">{dayOnly ? dict.reviews.basedOn(count) : `trên ${count} đánh giá`}</div>
              <a className="gr-score-link" href={url} target="_blank" rel="noopener noreferrer">
                {dayOnly ? dict.reviews.viewOnMaps : 'Xem trên Google Maps'}
              </a>
            </aside>
          )}

          <div className="gr-rail-wrap">
            {isNew && (
              <p className="gr-rail-label">
                {dayOnly
                  ? `Same Every Inn team · guest reviews at ${shown.branchName}`
                  : `Cùng đội ngũ Every Inn · khách nói về ${shown.branchName} (${shown.source.rating?.toFixed(1).replace('.', ',')}★ / ${shown.source.count} đánh giá)`}
              </p>
            )}
            <div className="gr-rail" tabIndex={0} role="region" aria-label={dayOnly ? `Google reviews for ${localizedBranchName}` : `Các đánh giá của khách về ${shown.branchName} trên Google`}>
              {shown.reviews.map((r) => (
                <article className="gr-card" key={r.name}>
                  {r.photos.length > 0 && (
                  <div className={`gr-photos gr-photos--${r.photos.length}`}>
                    {r.photos.map((src, i) => (
                      <img
                        key={src}
                        src={src}
                        alt={dayOnly ? `Guest photo by ${r.name} at ${localizedBranchName}${r.photos.length > 1 ? ` (${i + 1})` : ''}` : `Ảnh khách ${r.name} chụp tại ${shown.branchName}${r.photos.length > 1 ? ` (${i + 1})` : ''}`}
                        width={900}
                        height={900}
                        loading="lazy"
                        decoding="async"
                      />
                    ))}
                  </div>
                  )}
                  <div className="gr-body">
                    <p className="gr-text">“{r.text}”</p>
                    <div className="gr-meta">
                      <strong>{r.name}</strong>
                      <span className="gr-meta-right">
                        <span className="gr-stars" aria-label={dayOnly ? `${r.stars} stars` : `${r.stars} sao`}>{STARS}</span>
                        <GoogleG size={14} />
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
