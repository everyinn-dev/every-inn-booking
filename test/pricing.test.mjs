import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_PRICES,
  PRICE_MANAGER,
  getEffectivePrices,
  isSpecialDealActive,
  roundToThousand,
  formatYMD,
} from '../src/data/pricing.ts';

test('Promo: Normal weekday (Wednesday 2026-11-18) applies full discount', () => {
  const wednesday = new Date('2026-11-18T12:00:00+07:00');
  const haven = getEffectivePrices('haven', wednesday);
  const signature = getEffectivePrices('signature', wednesday);

  assert.equal(haven.isSale, true);
  assert.equal(haven.reason, 'promo');
  assert.equal(haven.badgeText, '-15%');
  assert.equal(haven.prices.combo3h, 314_000);
  assert.equal(haven.prices.overnight, 484_000);
  assert.equal(haven.prices.dayroom, 569_000);

  assert.equal(signature.isSale, true);
  assert.equal(signature.reason, 'promo');
  assert.equal(signature.badgeText, '-15%');
  assert.equal(signature.prices.combo3h, 331_000);
  assert.equal(signature.prices.overnight, 552_000);
  assert.equal(signature.prices.dayroom, 679_000);

  assert.equal(isSpecialDealActive(wednesday), true);
});

test('Promo: Friday (2026-11-20) keeps dayroom at base price, discounts combo3h & overnight', () => {
  const friday = new Date('2026-11-20T12:00:00+07:00');
  assert.equal(friday.getDay(), 5, 'Date should be Friday');

  const haven = getEffectivePrices('haven', friday);
  assert.equal(haven.isSale, true);
  assert.equal(haven.prices.combo3h, 314_000);
  assert.equal(haven.prices.overnight, 484_000);
  assert.equal(haven.prices.dayroom, BASE_PRICES.haven.dayroom); // 669,000 unchanged

  const signature = getEffectivePrices('signature', friday);
  assert.equal(signature.isSale, true);
  assert.equal(signature.prices.combo3h, 331_000);
  assert.equal(signature.prices.overnight, 552_000);
  assert.equal(signature.prices.dayroom, BASE_PRICES.signature.dayroom); // 799,000 unchanged

  assert.equal(isSpecialDealActive(friday), true);
});

test('Promo: Saturday (2026-11-21) excludes discount (day_excluded)', () => {
  const saturday = new Date('2026-11-21T12:00:00+07:00');
  assert.equal(saturday.getDay(), 6, 'Date should be Saturday');

  const haven = getEffectivePrices('haven', saturday);
  assert.equal(haven.isSale, false);
  assert.equal(haven.reason, 'day_excluded');
  assert.deepEqual(haven.prices, BASE_PRICES.haven);

  const signature = getEffectivePrices('signature', saturday);
  assert.equal(signature.isSale, false);
  assert.equal(signature.reason, 'day_excluded');
  assert.deepEqual(signature.prices, BASE_PRICES.signature);
});

test('Promo & SpecialDeal: Holidays (2026-11-22, 23, 24) exclude discount', () => {
  const holidays = [
    '2026-11-22T12:00:00+07:00',
    '2026-11-23T12:00:00+07:00',
    '2026-11-24T12:00:00+07:00',
  ];

  for (const dateStr of holidays) {
    const d = new Date(dateStr);
    const haven = getEffectivePrices('haven', d);
    const signature = getEffectivePrices('signature', d);

    assert.equal(haven.isSale, false, `Expected no sale on ${formatYMD(d)}`);
    assert.equal(haven.reason, 'holiday_excluded');
    assert.deepEqual(haven.prices, BASE_PRICES.haven);

    assert.equal(signature.isSale, false, `Expected no sale on ${formatYMD(d)}`);
    assert.equal(signature.reason, 'holiday_excluded');
    assert.deepEqual(signature.prices, BASE_PRICES.signature);

    assert.equal(isSpecialDealActive(d), false, `Special deal should be inactive on ${formatYMD(d)}`);
  }
});

test('Promo: -15% active until 2026-12-14, expired from 2026-12-15', () => {
  const lastDay = new Date('2026-12-14T22:00:00+07:00'); // Monday
  assert.equal(lastDay.getDay(), 1);
  const havenLast = getEffectivePrices('haven', lastDay);
  assert.equal(havenLast.isSale, true);

  const afterEnd = new Date('2026-12-15T12:00:00+07:00');
  const havenAfter = getEffectivePrices('haven', afterEnd);
  assert.equal(havenAfter.isSale, false);
  assert.equal(havenAfter.reason, 'expired');
});

test('SpecialDeal: 3+ nights -100k active until 2026-12-31 (beyond the -10% promo)', () => {
  assert.equal(PRICE_MANAGER.specialDeal.minUnits, 3);
  assert.equal(PRICE_MANAGER.specialDeal.flatOff, 100_000);
  assert.equal(isSpecialDealActive(new Date('2026-12-14T22:00:00+07:00')), true);
  assert.equal(isSpecialDealActive(new Date('2026-12-20T12:00:00+07:00')), true);
  assert.equal(isSpecialDealActive(new Date('2026-12-31T22:00:00+07:00')), true);
  assert.equal(isSpecialDealActive(new Date('2027-01-01T12:00:00+07:00')), false);
});

test('Promo: Sunday (2026-12-06) excludes Combo 3H from the discount, overnight & dayroom still discounted', () => {
  const sunday = new Date('2026-12-06T12:00:00+07:00');
  assert.equal(sunday.getDay(), 0, 'Date should be Sunday');

  const haven = getEffectivePrices('haven', sunday);
  assert.equal(haven.isSale, true);
  assert.equal(haven.prices.combo3h, BASE_PRICES.haven.combo3h); // 369,000 unchanged
  assert.equal(haven.prices.overnight, 484_000);
  assert.equal(haven.prices.dayroom, 569_000);

  const signature = getEffectivePrices('signature', sunday);
  assert.equal(signature.prices.combo3h, BASE_PRICES.signature.combo3h); // 389,000 unchanged
  assert.equal(signature.prices.overnight, 552_000);
  assert.equal(signature.prices.dayroom, 679_000);
});

test('Base prices (2026-11-21 revision)', () => {
  assert.deepEqual(BASE_PRICES.haven, { combo3h: 369_000, overnight: 569_000, dayroom: 669_000 });
  assert.deepEqual(BASE_PRICES.signature, { combo3h: 389_000, overnight: 649_000, dayroom: 799_000 });
});

test('roundToThousand: >= 500 rounds up, < 500 rounds down', () => {
  assert.equal(roundToThousand(313_650), 314_000);
  assert.equal(roundToThousand(679_150), 679_000);
  assert.equal(roundToThousand(500), 1_000);
  assert.equal(roundToThousand(499), 0);
  assert.equal(roundToThousand(551_500), 552_000);
  assert.equal(roundToThousand(551_499), 551_000);
});

test('MP-4 Premier: list prices 409k / 689k / 889k; the landing promo applies to Premier too (owner 2026-11-30)', () => {
  assert.deepEqual(BASE_PRICES.premier, { combo3h: 409_000, overnight: 689_000, dayroom: 889_000 });
  const wednesday = new Date('2026-11-18T12:00:00+07:00');
  const premier = getEffectivePrices('premier', wednesday);
  assert.equal(premier.isSale, true);
  assert.equal(premier.badgeText, '-15%');
  assert.deepEqual(premier.original, BASE_PRICES.premier);
  assert.equal(premier.prices.overnight, 586_000);
});

test('MP-4c Premier studios S00–S03 (35/35/35/40 m², landing shows 2 khách) point at existing landscape WebP files', async () => {
  const { existsSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const { PREMIER_ROOMS } = await import('../src/data/premierRooms.ts');
  assert.deepEqual(PREMIER_ROOMS.map((r) => [r.roomNumber, r.area, r.floor, r.photos.length]), [
    ['S00', 35, 1, 11],
    ['S01', 35, 1, 6],
    ['S02', 35, 2, 9],
    ['S03', 40, 3, 9],
  ]);
  assert.ok(PREMIER_ROOMS.every((r) => r.guestsLabel === '2 khách' && r.signature.length > 0));
  // owner's cover picks (files keep their names): S02 opens on photo 02, S03 on photo 07; the rest stay in order
  const byNo = Object.fromEntries(PREMIER_ROOMS.map((r) => [r.roomNumber, r]));
  assert.equal(byNo.S02.photos[0].sm, '/rooms/premier/s02/02-720.webp');
  assert.equal(byNo.S02.photos[0].lg, '/rooms/premier/s02/02-1280.webp');
  assert.equal(byNo.S02.photos[1].sm, '/rooms/premier/s02/01-720.webp');
  assert.equal(byNo.S03.photos[0].sm, '/rooms/premier/s03/07-720.webp');
  assert.deepEqual(byNo.S03.photos.map((p) => p.sm.slice(-11, -9)), ['07', '01', '02', '03', '04', '05', '06', '08', '09']);
  assert.equal(byNo.S00.photos[0].sm, '/rooms/premier/s00/01-720.webp');
  // owner 2026-12-15: real floors S00 lầu 1 · S01 lầu 2 · S02 lầu 3 · S03 lầu 4 — only S00 leads with its floor
  assert.equal(byNo.S00.signature[0].label, 'Lầu 1');
  assert.equal(byNo.S01.signature[0].label, 'Ban công');
  assert.match(byNo.S02.shortDesc, /lầu 3/);
  assert.match(byNo.S03.description[0], /lầu 4/);
  for (const r of PREMIER_ROOMS) {
    for (const p of r.photos) {
      for (const src of [p.sm, p.lg]) assert.ok(existsSync(fileURLToPath(new URL(`../public${src}`, import.meta.url))), src);
    }
  }
});
