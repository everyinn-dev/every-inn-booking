/**
 * MKT-3b & MKT-4 — Multi-language ('vi' default + '/[locale]' extensible registry),
 * Day-Stay-Only ('dayuse' 15:00 – 12:00) enforcement on non-VI pages,
 * Airbnb-style promotion translation rendering, hreflang alternates, FAQ JSON-LD, and Policy pages.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import {
  ACTIVE_LOCALES,
  DEFAULT_LOCALE,
  LOCALE_REGISTRY,
  formatMoney,
  isDayStayOnlyLocale,
  isNonDefaultLocale,
  isSupportedLocale,
} from "../src/i18n/locales.ts";
import {
  buildLocaleAlternates,
  localePolicyPath,
  localePremierPath,
  localeRoomPath,
  switchLocaleUrl,
  toCanonicalViPath,
} from "../src/i18n/urls.ts";
import { DICTIONARIES } from "../src/i18n/dictionaries.ts";
import {
  filterAndLocalizeCampaigns,
  isDayusePromo,
  localizePromoDescription,
  localizePromoName,
  localizePromoTermsRows,
} from "../src/lib/promoI18n.ts";
import {
  buildRoomPricing,
  findRoomPrice,
  findRoomPriceForLocale,
  panelPropsFor,
  promoBadgeForLocale,
} from "../src/lib/server/roomPricing.ts";
import { storefrontDoc } from "../src/lib/server/devMock.ts";

const resolve = (rel) => fileURLToPath(new URL(rel, import.meta.url));
const read = (rel) => readFileSync(resolve(rel), "utf8");

describe("MKT-3b extensible locale registry & URL preservation", () => {
  it("keeps 'vi' as default locale, 'en' active, and pre-registers 'ko' & 'ja' for 1-flag activation", () => {
    assert.equal(DEFAULT_LOCALE, "vi");
    assert.deepEqual(ACTIVE_LOCALES, ["vi", "en"]);
    assert.equal(isSupportedLocale("vi"), true);
    assert.equal(isSupportedLocale("en"), true);
    assert.equal(isNonDefaultLocale("vi"), false);
    assert.equal(isNonDefaultLocale("en"), true);
    assert.equal(isNonDefaultLocale("fr"), false);
    assert.equal(isDayStayOnlyLocale("vi"), false);
    assert.equal(isDayStayOnlyLocale("en"), true);
    assert.equal(isDayStayOnlyLocale("ko"), true);
    assert.equal(isDayStayOnlyLocale("ja"), true);
    assert.ok(LOCALE_REGISTRY.some((l) => l.code === "ko" && l.active === false));
    assert.ok(LOCALE_REGISTRY.some((l) => l.code === "ja" && l.active === false));
    assert.equal(formatMoney(669000, "en"), "669,000₫");
  });

  it("switchLocaleUrl preserves Google Ads ?utm_*&gclid=... strictly BEFORE #hash across every route", () => {
    const search = "?utm_source=google&utm_medium=cpc&gclid=EAIaIQobChMI_test";
    assert.equal(
      switchLocaleUrl("/", "en", search, "#class-premier"),
      `/en${search}#class-premier`,
    );
    assert.equal(
      switchLocaleUrl("/en", "vi", search, "#class-signature"),
      `/${search}#class-signature`,
    );
    assert.equal(
      switchLocaleUrl("/room/signature-102", "en", search, ""),
      `/en/room/signature-102${search}`,
    );
    assert.equal(
      switchLocaleUrl("/en/premier/s00", "vi", search, ""),
      `/premier/s00${search}`,
    );
    assert.equal(
      switchLocaleUrl("/chinh-sach", "en", search, ""),
      `/en/policy${search}`,
    );
    assert.equal(
      switchLocaleUrl("/en/policy", "vi", search, ""),
      `/chinh-sach${search}`,
    );
    assert.equal(toCanonicalViPath("/en/room/haven-101"), "/room/haven-101");
    assert.equal(localeRoomPath("haven-101", "en"), "/en/room/haven-101");
    assert.equal(localePremierPath("s03", "en"), "/en/premier/s03");
    assert.equal(localePolicyPath("vi"), "/chinh-sach");
    assert.equal(localePolicyPath("en"), "/en/policy");
  });

  it("buildLocaleAlternates emits canonical + vi-VN, en, and x-default hreflang links", () => {
    const homeEn = buildLocaleAlternates("/", "en");
    assert.equal(homeEn.canonical, "/en");
    assert.deepEqual(homeEn.languages, {
      "vi-VN": "/",
      en: "/en",
      "x-default": "/",
    });

    const policyEn = buildLocaleAlternates("/chinh-sach", "en");
    assert.equal(policyEn.canonical, "/en/policy");
    assert.deepEqual(policyEn.languages, {
      "vi-VN": "/chinh-sach",
      en: "/en/policy",
      "x-default": "/chinh-sach",
    });
  });
});

describe("MKT-3b Day-Stay-Only ('dayuse' 15:00 – 12:00) pricing & promotion filtering on non-VI locales", () => {
  it("findRoomPriceForLocale returns ONLY dayroom rates on 'en', never combo3h or overnight", () => {
    const ctx = buildRoomPricing(storefrontDoc(), true);

    // Default VI keeps cheapest across combo3h / overnight / dayroom (Signature 202 combo3h = 389k -> 350k)
    const viInfo = findRoomPrice(ctx, { id: "signature-202", roomNumber: "202" });
    assert.equal(viInfo.fromOriginal, 389000);
    assert.ok(viInfo.from < 389000);

    // English ('en') returns strictly Daily Stay ('dayroom' = 799k -> discounted dayroom), nulling combo3h & overnight
    const enInfo = findRoomPriceForLocale(ctx, { id: "signature-202", roomNumber: "202" }, "en");
    assert.deepEqual(enInfo.rates, { combo3h: null, overnight: null, dayroom: 799000 });
    assert.equal(enInfo.promoRates.combo3h, null);
    assert.equal(enInfo.promoRates.overnight, null);
    assert.ok(enInfo.from >= 600000, `expected dayroom rate >= 600k on /en, got ${enInfo.from}`);

    const enPanel = panelPropsFor(ctx, { id: "signature-202", roomNumber: "202" }, "Signature 202", false, "en");
    assert.equal(enPanel.locale, "en");
    assert.equal(enPanel.rates.combo3h, null);
    assert.equal(enPanel.rates.overnight, null);
    assert.equal(enPanel.rates.dayroom, 799000);
  });

  it("excludes hourly-only and overnight-only promotions from non-VI badges, room panels, and campaigns", () => {
    const hourlyOnly = {
      id: "prm-hourly",
      name: "Combo 3h giảm 25%",
      description: null,
      discountType: "percentage",
      discountValue: 25,
      applicableBookingTypes: ["hourly"],
    };
    const overnightOnly = {
      id: "prm-night",
      name: "Qua đêm giảm 20%",
      description: null,
      discountType: "percentage",
      discountValue: 20,
      applicableBookingTypes: ["overnight"],
    };
    const dayuseExcludedAllDays = {
      id: "prm-excl",
      name: "Loại trừ phòng ngày",
      description: null,
      discountType: "percentage",
      discountValue: 30,
      applicableDaysOfWeek: [1, 2],
      exclusionRules: [{ days: [1, 2], bookingTypes: ["dayuse"] }],
    };
    const dayusePromo = {
      id: "prm-day",
      name: "Ưu đãi phòng ngày −15%",
      description: "Giảm 15% phòng ngày",
      discountType: "percentage",
      discountValue: 15,
      applicableBookingTypes: ["overnight", "dayuse"],
      applicableDaysOfWeek: [0, 1, 2, 3, 4],
      translations: {
        en: {
          name: "Weekday Daily Stay −15%",
          description: "Save 15% on Sun–Thu daily stays",
        },
      },
    };

    assert.equal(isDayusePromo(hourlyOnly), false);
    assert.equal(isDayusePromo(overnightOnly), false);
    assert.equal(isDayusePromo(dayuseExcludedAllDays), false);
    assert.equal(isDayusePromo(dayusePromo), true);

    // Monday 2026-12-07: VI badge sees -30% (valid on hourly/overnight), EN badge sees ONLY -15% dayuse!
    const allPromos = [hourlyOnly, overnightOnly, dayuseExcludedAllDays, dayusePromo];
    assert.equal(promoBadgeForLocale(allPromos, "2026-12-07", "vi"), "-30%");
    assert.equal(promoBadgeForLocale(allPromos, "2026-12-07", "en"), "-15%");

    // Admin custom translations win on 'en', with clean dayuse terms
    assert.equal(localizePromoName(dayusePromo, "en"), "Weekday Daily Stay −15%");
    assert.equal(localizePromoDescription(dayusePromo, "en"), "Save 15% on Sun–Thu daily stays");
    const rows = localizePromoTermsRows(dayusePromo, "en");
    assert.ok(rows.some((r) => r.label === "Stay type" && r.value.includes("15:00") && r.value.includes("12:00")));

    // Campaigns: hourly-only campaign is dropped on 'en'; mixed campaign keeps only dayuse promo & uses translations.en
    const campaigns = [
      {
        id: "cmp-hourly",
        title: "Combo giờ vàng",
        lines: ["Giảm 25% combo 3h"],
        startDate: null,
        endDate: null,
        headline: { discountType: "percentage", discountValue: 25, text: "-25%" },
        promotionIds: ["prm-hourly"],
        promotions: [{ id: "prm-hourly", name: hourlyOnly.name, discountText: "Giảm 25%", terms: [] }],
        generalTerms: [],
      },
      {
        id: "cmp-mixed",
        title: "Ưu đãi mùa lễ hội",
        lines: ["Giảm 25% combo 3h", "Giảm 15% phòng ngày"],
        translations: {
          en: {
            title: "Festive Direct Offer",
            lines: ["15% off Daily Stays (Sun–Thu)", "Extra 10–15% off multi-night bookings"],
          },
        },
        startDate: null,
        endDate: null,
        headline: { discountType: "percentage", discountValue: 25, text: "-25%" },
        promotionIds: ["prm-hourly", "prm-day"],
        promotions: [],
        generalTerms: [],
      },
    ];

    const localized = filterAndLocalizeCampaigns(campaigns, allPromos, "en");
    assert.equal(localized.length, 1);
    assert.equal(localized[0].id, "cmp-mixed");
    assert.equal(localized[0].title, "Festive Direct Offer");
    assert.deepEqual(localized[0].lines, [
      "15% off Daily Stays (Sun–Thu)",
      "Extra 10–15% off multi-night bookings",
    ]);
    assert.deepEqual(localized[0].promotionIds, ["prm-day"]);
    assert.equal(localized[0].headline?.text, "-15%");
    assert.equal(localized[0].promotions[0].name, "Weekday Daily Stay −15%");
  });
});

describe("MKT-4 SEO, FAQPage 1:1 parity, Policy pages & Private Portal Isolation", () => {
  it("FaqSection renders 1:1 FAQPage JSON-LD matching visible <details>/<summary> questions in both VI and EN", () => {
    const faqSrc = read("../src/components/FaqSection.tsx");
    assert.match(faqSrc, /"@type":\s*"FAQPage"/);
    assert.match(faqSrc, /<details/);
    assert.match(faqSrc, /<summary/);
    assert.ok(DICTIONARIES.vi.faq.items.length >= 5);
    assert.equal(DICTIONARIES.en.faq.items.length, DICTIONARIES.vi.faq.items.length);
    // EN FAQ never advertises hourly or overnight stays
    for (const item of DICTIONARIES.en.faq.items) {
      assert.doesNotMatch(item.answer, /combo 3h|3-hour|overnight shift/i);
    }
    // HotelSchema no longer duplicates hardcoded FAQPage JSON-LD
    const hotelSchema = read("../src/components/HotelSchema.tsx");
    assert.doesNotMatch(hotelSchema, /"@type":\s*"FAQPage"/);
  });

  it("Header mounts LanguageSwitcher only on public guest headers (hidden when partner prop is set)", () => {
    const header = read("../src/components/Header.tsx");
    assert.match(header, /\{!partner && <LanguageSwitcher/);
    const middleware = read("../src/middleware.ts");
    assert.match(middleware, /x-ei-locale/);
    assert.match(middleware, /matcher:\s*\["\/en",\s*"\/en\/:path\*",\s*"\/ko",\s*"\/ko\/:path\*",\s*"\/ja",\s*"\/ja\/:path\*"\]/);
  });

  it("Non-VI pages enforce isNonDefaultLocale guard, force-dynamic, hreflang alternates, and A2 RoomPricePanel CTAs", () => {
    for (const rel of [
      "../src/app/[locale]/page.tsx",
      "../src/app/[locale]/room/[id]/page.tsx",
      "../src/app/[locale]/premier/[slug]/page.tsx",
      "../src/app/[locale]/policy/page.tsx",
    ]) {
      const src = read(rel);
      assert.match(src, /export const dynamic = ['"]force-dynamic['"]/, rel);
      assert.match(src, /isNonDefaultLocale\(locale\)/, rel);
      assert.match(src, /buildLocaleAlternates\(/, rel);
    }

    const panel = read("../src/components/RoomPricePanel.tsx");
    assert.match(panel, /rp-daystay-chip/);
    assert.match(panel, /rp-msg-primary-wa/);
  });
});
