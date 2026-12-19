/**
 * Landing v2 (owner 2026-11-30): Noel promo cards back on the home page (also for Premier), branch maps + reviews
 * per branch, branch 1 named "Every Inn Nguyễn Công Hoan", Premier intro card with 3 minimal tiles, whole-card links.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getEffectivePrices } from '../src/data/pricing.ts';
import { BRAND_PITCH, BRANCH_CBT, BRANCH_NAME, BRANCH_PXL } from '../src/data/branches.ts';
import { PREMIER_HIGHLIGHTS } from '../src/data/premierRooms.ts';
import { REVIEWS_BY_BRANCH } from '../src/data/reviews.ts';

const src = (p) => readFileSync(resolve(p), 'utf8');

test('Premier gets the landing promo on the same days as Haven / Signature', () => {
  const wed = new Date('2026-12-02T12:00:00+07:00');
  const sat = new Date('2026-12-05T12:00:00+07:00');
  const after = new Date('2026-12-15T12:00:00+07:00');
  const p = getEffectivePrices('premier', wed);
  assert.equal(p.isSale, true);
  assert.equal(p.badgeText, '-15%');
  assert.equal(p.prices.overnight, 586_000); // 689k − 15 %
  assert.equal(getEffectivePrices('premier', sat).isSale, false); // Saturday: list price
  assert.equal(getEffectivePrices('premier', after).isSale, false); // after 14/12
  assert.equal(getEffectivePrices('premier', new Date('2026-12-06T12:00:00+07:00')).prices.combo3h, 409_000); // Sunday: no combo discount
});

test('home renders the promo strip (Core campaigns) when the price table is hidden; card badges come from Core', () => {
  const home = src('src/app/page.tsx');
  assert.match(home, /roomPricingOn && <PromoShowcase section campaigns=\{campaigns\} webBooking=\{bookingOn\} \/>/);
  // web booking off (prod) → the note must not promise "đặt trực tuyến"
  const strip = src('src/components/PromoShowcase.tsx');
  assert.match(strip, /Ưu đãi được hệ thống tự tính trên giá phòng khi xem, đặt trực tuyến hoặc khi Home báo giá\./);
  assert.match(strip, /Giá hệ thống tự tính theo ưu đãi khi xem từng phòng — hãy liên hệ Home để kiểm tra lịch trống và giá chính xác nhé\./);
  assert.match(src('src/components/PremierRoomCard.tsx'), /\{badge && <span className="room-sale-badge">\{badge\}<\/span>\}/);
  assert.match(src('src/components/RoomCard.tsx'), /\{badge && <span className="room-sale-badge">\{badge\}<\/span>\}/);
});

test('branches: names, maps and the brand pitch', () => {
  assert.equal(BRANCH_PXL.name, 'Every Inn Nguyễn Công Hoan');
  assert.equal(BRANCH_NAME['prop-01'], 'Nguyễn Công Hoan');
  assert.equal(BRANCH_CBT.mapsUrl, 'https://maps.app.goo.gl/9tfvsXeN24cdWY9v9');
  for (const b of [BRANCH_PXL, BRANCH_CBT]) assert.match(b.embedUrl, /^https:\/\/www\.google\.com\/maps\/embed\?pb=/);
  assert.match(BRAND_PITCH, /Phan Xích Long.*Quận 1.*Tân Định.*15 phút/);
  assert.match(src('src/app/layout.tsx'), /Phan Xích Long, sát Quận 1/);
});

test('room pages show the map and the reviews of their own branch, before the footer', () => {
  const room = src('src/app/room/[id]/page.tsx');
  assert.match(room, /<BranchMap branch=\{BRANCH_PXL\} \/>/);
  assert.match(room, /<GoogleReviews branchId=\{BRANCH_PXL\.id\} compact \/>\s*<\/main>\s*<Footer/);
  const pre = src('src/app/premier/[slug]/page.tsx');
  assert.match(pre, /<BranchMap branch=\{BRANCH_CBT\} \/>/);
  assert.match(pre, /<GoogleReviews branchId=\{BRANCH_CBT\.id\} compact \/>\s*<\/main>\s*<Footer/);
  assert.match(src('src/components/Location.tsx'), /showBranch2 \? \[BRANCH_PXL, BRANCH_CBT\] : \[BRANCH_PXL\]/);
});

test('reviews per branch: Cầm Bá Thước shows its own Google reviews (4,8★ / 35) with the Manor merger note', () => {
  assert.ok(REVIEWS_BY_BRANCH['prop-01'].reviews.length > 0);
  const cbt = REVIEWS_BY_BRANCH['prop-02'];
  assert.equal(cbt.branchName, 'Every Inn Cầm Bá Thước');
  assert.equal(cbt.source.url, BRANCH_CBT.mapsUrl);
  assert.deepEqual([cbt.source.rating, cbt.source.count], [4.8, 35]);
  assert.ok(cbt.reviews.length >= 6 && cbt.reviews.every((r) => r.stars === 5 && r.text.length > 0));
  assert.match(cbt.note, /Manor.*sáp nhập vào Every Inn/);
  assert.match(BRANCH_CBT.mapNote, /Manor.*sáp nhập vào Every Inn/);
  assert.match(src('src/components/GoogleReviews.tsx'), /r\.photos\.length > 0 &&/);
  const withPhotos = Object.fromEntries(cbt.reviews.map((r) => [r.name, r.photos.length]));
  assert.deepEqual([withPhotos['Thư Bùi'], withPhotos['Vi Hà'], withPhotos['Thanh Mai'], withPhotos['Thanh Ngoc Tran']], [2, 2, 1, 1]);
  for (const r of cbt.reviews) for (const ph of r.photos) assert.ok(existsSync(resolve('public' + ph)), ph);
});

test('Premier intro: 3 tiles with the owner wording, inside the intro card', () => {
  assert.deepEqual(PREMIER_HIGHLIGHTS.map((h) => h.label), ['Ô tô đón tận cửa', 'Bãi đỗ ô tô sát nhà (có phí)', 'Phòng rộng thoáng, có bếp']);
  assert.match(src('src/components/Rooms.tsx'), /<div className="pre-intro">[\s\S]*<PremierHighlights className="pre-hl-min" \/>\s*<\/div>/);
});

test('whole Premier card opens the studio; classes say which branch they are at', () => {
  assert.match(src('src/components/PremierRoomCard.tsx'), /className="pre-card-link"/);
  assert.match(src('src/app/globals.css'), /\.pre-card-link::after \{ content: ''; position: absolute; inset: 0; \}/);
  assert.match(src('src/components/Rooms.tsx'), /<BranchNote branch=\{BRANCH_PXL\} \/>/);
});
