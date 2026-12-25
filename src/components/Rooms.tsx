import React from 'react';
import { ROOM_CLASSES, getRoomsByClass } from '../data/rooms';
import RoomCard from './RoomCard';
import { BRAND_PITCH, BRANCH_PXL, PREMIER, type BranchInfo } from '../data/branches';
import { PremierIcon } from './PremierIcons';
import { PREMIER_COMMON, PREMIER_ROOMS } from '../data/premierRooms';
import { PremierFeatureList, PremierHighlights, PremierPerk } from './PremierParts';
import PremierRoomCard from './PremierRoomCard';
import { HOTLINE, HOTLINE_TEL, MESSENGER_URL, WHATSAPP_URL, ZALO_URL } from '../data/contact';
import { DEFAULT_LOCALE, isDayStayOnlyLocale } from '@/i18n/locales';
import { getDictionary } from '@/i18n/dictionaries';
import { MessengerIcon, PhoneIcon, WhatsAppIcon, ZaloIcon } from './Icons';

const CLASS_META: Record<string, { tagline: string; badge: string | null; pillars: string[] }> = {
  Signature: {
    tagline: 'Không gian boutique cao cấp, cửa sổ / ban công thoáng đón sáng tự nhiên — lý tưởng cho Staycation cặp đôi & cuối tuần.',
    badge: 'Phổ biến nhất',
    pillars: [
      'Staycation cặp đôi & cuối tuần',
      'Máy chiếu 80" Full HD (102, 302) / Smart TV (202)',
      'Ô tô đón trả đầu hẻm (~30m)',
      'Gửi xe máy miễn phí trong sảnh',
    ],
  },
  Haven: {
    tagline: 'Phòng riêng gọn gàng, sạch đẹp, tiết kiệm — đủ tiện nghi cho mọi hành trình ngắn ngày hoặc công tác.',
    badge: null,
    pillars: [
      'Phòng riêng sạch đẹp, giá mềm',
      'Tự check-in 24/7 có quản gia hỗ trợ',
      'Ô tô đón trả đầu hẻm (~30m)',
      'Gửi xe máy miễn phí trong sảnh',
    ],
  },
};

const PREMIER_PILLARS = [
  'Co-Living & Digital Nomad · Wi-Fi riêng từng phòng',
  'Studio 35–40 m² bếp riêng · Máy chiếu 100" Full HD',
  'Thuê tuần & tháng trọn gói (bao điện nước, giặt sấy, dọn phòng mỗi tuần)',
];

/** RP-4: landing room id → its cheapest list price from Booking Core (absent = static class price). */
type FromPrices = Record<string, number>;
/** PC-3: landing room id → its promotion sticker from Booking Core ("-15%"); absent = none */
type Badges = Record<string, string>;

/** Which branch a class lives at — one quiet line under the class name. */
function BranchNote({ branch }: { branch: Pick<BranchInfo, 'name' | 'street'> }) {
  return (
    <p className="branch-note">
      <PremierIcon name="pin" size={14} />
      <span>
        <strong>{branch.name}</strong> · {branch.street}
      </span>
    </p>
  );
}

function ClassBlock({
  className,
  prices,
  originalPrices,
  badges,
  locale = DEFAULT_LOCALE,
}: {
  className: string;
  prices?: FromPrices;
  originalPrices?: FromPrices;
  badges?: Badges;
  locale?: string;
}) {
  const rooms = getRoomsByClass(className);
  const dayOnly = isDayStayOnlyLocale(locale);
  const dict = getDictionary(locale);
  const viMeta = CLASS_META[className] ?? { tagline: '', badge: null, pillars: [] };
  const tagline = dayOnly
    ? className === 'Signature'
      ? dict.rooms.signatureTagline
      : dict.rooms.havenTagline
    : viMeta.tagline;
  const badge = dayOnly ? (className === 'Signature' ? dict.rooms.popularBadge : null) : viMeta.badge;
  const pillars = dayOnly
    ? className === 'Signature'
      ? dict.rooms.signaturePillars
      : dict.rooms.havenPillars
    : viMeta.pillars;
  const pxlLocalized = dict.rooms.branchAddresses[BRANCH_PXL.id] ?? BRANCH_PXL;

  return (
    <div className="room-class-block" id={`class-${className.toLowerCase()}`}>
      <div className="room-class-header">
        <div>
          <h3>
            {className}
            {badge && <span className="class-badge" style={{ marginLeft: 8 }}>{badge}</span>}
          </h3>
          {dayOnly ? <BranchNote branch={pxlLocalized} /> : <BranchNote branch={BRANCH_PXL} />}
          <p>{tagline}</p>
          {pillars.length > 0 && (
            <ul className="ei-class-pillars" aria-label={dayOnly ? `${className} highlights` : `Điểm nổi bật hạng ${className}`}>
              {pillars.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="room-grid">
        {rooms.map((room) => (
          <RoomCard key={room.id} room={room} fromPrice={prices?.[room.id]} originalFromPrice={originalPrices?.[room.id]} badge={badges?.[room.id]} locale={locale} />
        ))}
      </div>
    </div>
  );
}

/**
 * Premier (Every Inn Cầm Bá Thước): one intro card — name, branch, a short line and the three highlight tiles —
 * then the day-stay perk, the landscape studio cards S00–S03 and what every studio has.
 */
function PremierBlock({
  prices,
  originalPrices,
  badges,
  locale = DEFAULT_LOCALE,
}: {
  prices?: FromPrices;
  originalPrices?: FromPrices;
  badges?: Badges;
  locale?: string;
}) {
  const dayOnly = isDayStayOnlyLocale(locale);
  const dict = getDictionary(locale);
  const cbtLocalized = dict.rooms.branchAddresses[PREMIER.branch.id] ?? PREMIER.branch;
  const pillars = dayOnly ? dict.rooms.premierPillars : PREMIER_PILLARS;

  return (
    <div className="room-class-block" id="class-premier">
      {dayOnly ? (
        <div className="pre-intro">
          <div className="pre-intro-head">
            <h3>
              {PREMIER.name}
              <span className="class-badge">{dict.rooms.newBranchBadge}</span>
            </h3>
            <BranchNote branch={cbtLocalized} />
            <p className="pre-intro-text">{dict.rooms.premierTagline}</p>
          </div>
          <PremierHighlights className="pre-hl-min" locale={locale} />
        </div>
      ) : (
        <div className="pre-intro">
          <div className="pre-intro-head">
            <h3>
              {PREMIER.name}
              <span className="class-badge">Chi nhánh mới</span>
            </h3>
            <BranchNote branch={PREMIER.branch} />
            <p className="pre-intro-text">{PREMIER.tagline}</p>
          </div>
          <PremierHighlights className="pre-hl-min" />
        </div>
      )}
      <ul className="ei-class-pillars ei-class-pillars--premier" aria-label={dayOnly ? 'Premier Co-Living & long-stay highlights' : 'Điểm nổi bật Co-Living & dài ngày Premier'}>
        {pillars.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <PremierPerk locale={locale} />
      <div className="pre-grid">
        {PREMIER_ROOMS.map((room, i) => (
          <PremierRoomCard key={room.id} room={room} priority={i === 0} fromPrice={prices?.[room.id]} originalFromPrice={originalPrices?.[room.id]} badge={badges?.[room.id]} locale={locale} />
        ))}
      </div>
      <div className="pre-common">
        <p className="pre-common-title">{dayOnly ? dict.rooms.premierCommonTitle : 'Mọi studio Premier đều có'}</p>
        <PremierFeatureList items={dayOnly ? dict.rooms.premierCommon : PREMIER_COMMON} />
      </div>
    </div>
  );
}

export function SharedValueStrip({ locale = DEFAULT_LOCALE }: { locale?: string }) {
  const dayOnly = isDayStayOnlyLocale(locale);
  const dict = getDictionary(locale);

  if (dayOnly) {
    return (
      <section className="ei-perks-section" aria-label={dict.perks.sectionAria}>
        <div className="container">
          <div className="ei-perks-panel">
            <div className="ei-perks-grid">
              {dict.perks.cards.map((card) => (
                <div key={card.title} className="ei-perk-card">
                  <h4>{card.title}</h4>
                  <ul>
                    {card.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="ei-direct-cta">
              <p className="ei-direct-cta-lead">{dict.perks.directCtaLead}</p>
              <div className="ei-direct-cta-btns">
                <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="ei-cta-pill is-whatsapp" data-track="whatsapp_click">
                  <WhatsAppIcon size={17} />
                  <span>WhatsApp</span>
                </a>
                <a href={MESSENGER_URL} target="_blank" rel="noopener noreferrer" className="ei-cta-pill is-messenger" data-track="messenger_click">
                  <MessengerIcon size={17} />
                  <span>Messenger</span>
                </a>
                <a href={HOTLINE_TEL} className="ei-cta-pill is-phone" data-track="phone_click">
                  <PhoneIcon size={16} />
                  <span>{dict.perks.callButton(HOTLINE)}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="ei-perks-section" aria-label="Tiện ích chung và chính sách đặt phòng trực tiếp">
      <div className="container">
        <div className="ei-perks-panel">
          <div className="ei-perks-grid">
            <div className="ei-perk-card">
              <h4>📍 Vị trí trung tâm chuẩn xác</h4>
              <ul>
                <li><strong>5 phút</strong> tới Nhà thờ &amp; Chợ Tân Định (Quận 1)</li>
                <li><strong>~10 phút</strong> tới ga Metro Ba Son</li>
                <li><strong>~15 phút</strong> tới sân bay Tân Sơn Nhất (SGN)</li>
                <li>Ngay khu phố ẩm thực Phan Xích Long</li>
              </ul>
            </div>
            <div className="ei-perk-card">
              <h4>✨ Tiện ích chung miễn phí (2 cơ sở)</h4>
              <ul>
                <li><strong>Gửi xe máy miễn phí</strong>, an toàn trong sảnh nhà</li>
                <li><strong>Tự check-in 24/7</strong>, luôn có quản gia hỗ trợ</li>
                <li><strong>Giặt sấy tự phục vụ miễn phí</strong> (có sẵn nước giặt &amp; xả)</li>
                <li><strong>Gói tuần &amp; tháng:</strong> bao điện nước, Wi-Fi tốc độ cao &amp; dọn phòng hằng tuần</li>
              </ul>
            </div>
            <div className="ei-perk-card">
              <h4>💎 Chính sách đặt trực tiếp</h4>
              <ul>
                <li>Đặt trực tiếp luôn có <strong>chiết khấu tốt nhất trên giá niêm yết</strong></li>
                <li>Giảm thêm <strong>10% – 15%</strong> khi đặt nhiều đêm</li>
                <li>Ưu đãi <strong>công tác doanh nghiệp từ 20%</strong> (có xuất hoá đơn doanh nghiệp)</li>
                <li>Nhận phòng <strong>15:00</strong> · Trả phòng <strong>12:00</strong> (linh hoạt theo giờ / qua đêm)</li>
              </ul>
            </div>
          </div>
          <div className="ei-direct-cta">
            <p className="ei-direct-cta-lead">Liên hệ trực tiếp để kiểm tra phòng trống &amp; nhận báo giá tuần/tháng hoặc nhiều đêm:</p>
            <div className="ei-direct-cta-btns">
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="ei-cta-pill is-whatsapp" data-track="whatsapp_click">
                <WhatsAppIcon size={17} />
                <span>WhatsApp</span>
              </a>
              <a href={ZALO_URL} target="_blank" rel="noopener noreferrer" className="ei-cta-pill is-zalo" data-track="zalo_click">
                <ZaloIcon size={17} />
                <span>Zalo</span>
              </a>
              <a href={MESSENGER_URL} target="_blank" rel="noopener noreferrer" className="ei-cta-pill is-messenger" data-track="messenger_click">
                <MessengerIcon size={17} />
                <span>Messenger</span>
              </a>
              <a href={HOTLINE_TEL} className="ei-cta-pill is-phone" data-track="phone_click">
                <PhoneIcon size={16} />
                <span>Gọi {HOTLINE}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Rooms({
  showPremier = false,
  prices,
  originalPrices,
  badges,
  locale = DEFAULT_LOCALE,
}: {
  showPremier?: boolean;
  prices?: FromPrices;
  originalPrices?: FromPrices;
  badges?: Badges;
  locale?: string;
}) {
  const dayOnly = isDayStayOnlyLocale(locale);
  const dict = getDictionary(locale);

  return (
    <section id="rooms" className="room-classes" aria-labelledby="rooms-heading">
      <div className="container">
        <div className="section-heading">
          <h2 id="rooms-heading">{dayOnly ? dict.rooms.sectionHeading : 'Lựa chọn Hạng phòng dành cho bạn'}</h2>
          <p>
            {dayOnly ? dict.rooms.brandPitch : BRAND_PITCH}{' '}
            {dayOnly
              ? showPremier
                ? dict.rooms.threeClasses
                : dict.rooms.twoClasses
              : showPremier
                ? 'Ba hạng phòng tại hai chi nhánh cho mọi nhu cầu lưu trú.'
                : 'Hai hạng phòng cho mọi nhu cầu lưu trú.'}
          </p>
        </div>
        <div id="rooms-root" aria-live="polite">
          {showPremier && <PremierBlock prices={prices} originalPrices={originalPrices} badges={badges} locale={locale} />}
          {ROOM_CLASSES.map((cls) => (
            <ClassBlock key={cls} className={cls} prices={prices} originalPrices={originalPrices} badges={badges} locale={locale} />
          ))}
        </div>
      </div>
    </section>
  );
}
