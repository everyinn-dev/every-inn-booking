/**
 * MKT-1 / MKT-2 — Google Ads bootstrap, dynamic SITE_ORIGIN, conversion tracking,
 * private-route isolation (/partner*, /nhan-phong/*), WhatsApp & multi-channel CTAs, and ad-promise copy parity.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, it } from "node:test";
import { setBffTestEnv } from "../src/lib/server/bff.ts";
import {
  DEFAULT_SITE_ORIGIN,
  getSiteOrigin,
  getSiteOriginSync,
  getTrackingConfig,
  normalizeSiteOrigin,
  parseTrackingConfig,
} from "../src/lib/server/siteOrigin.ts";
import { buildGtagInitScript, classifyContactHref, isPrivateTrackingPath } from "../src/lib/tracking.ts";
import { HOTLINE, HOTLINE_TEL, IG_URL, MESSENGER_URL, WHATSAPP_URL, ZALO_URL } from "../src/data/contact.ts";
import robots from "../src/app/robots.ts";
import sitemap from "../src/app/sitemap.ts";

const resolve = (rel) => fileURLToPath(new URL(rel, import.meta.url));
const read = (rel) => readFileSync(resolve(rel), "utf8");

function stripJsonc(text) {
  let out = "";
  let inStr = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inStr) {
      out += ch;
      if (ch === "\\") {
        out += next ?? "";
        i++;
      } else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      out += ch;
    } else if (ch === "/" && next === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      out += "\n";
    } else if (ch === "/" && next === "*") {
      i += 2;
      while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++;
      i++;
    } else {
      out += ch;
    }
  }
  return out.replace(/,(\s*[}\]])/g, "$1");
}

beforeEach(() => {
  setBffTestEnv(null);
});

describe("MKT-1 / MKT-2: wrangler.jsonc & SITE_ORIGIN environment gating", () => {
  it("configures Google Ads tag on prod only and leaves UAT dev tracking IDs empty", () => {
    const cfg = JSON.parse(stripJsonc(read("../wrangler.jsonc")));
    assert.equal(cfg.vars?.SITE_ORIGIN, "https://saigonliving.hi-everyinn.workers.dev");
    assert.equal(cfg.vars?.GOOGLE_ADS_ID, "AW-18651590715");
    assert.equal(cfg.vars?.GOOGLE_ADS_PAGEVIEW_SEND_TO, "AW-18651590715/HpezCPuV5tIdELvg4r1F");
    assert.equal(cfg.vars?.GA4_MEASUREMENT_ID, "G-41CML64NN9");

    assert.equal(cfg.env?.dev?.vars?.SITE_ORIGIN, "https://saigonliving-dev.hi-everyinn.workers.dev");
    assert.equal(cfg.env?.dev?.vars?.GOOGLE_ADS_ID, "");
    assert.equal(cfg.env?.dev?.vars?.GOOGLE_ADS_PAGEVIEW_SEND_TO, "");
    assert.equal(cfg.env?.dev?.vars?.GA4_MEASUREMENT_ID, "");
  });

  it("normalizes SITE_ORIGIN safely and propagates to robots.ts & sitemap.ts", async () => {
    assert.equal(normalizeSiteOrigin("https://everyinn.vn/"), "https://everyinn.vn");
    assert.equal(normalizeSiteOrigin("javascript:alert(1)"), DEFAULT_SITE_ORIGIN);
    assert.equal(normalizeSiteOrigin(""), DEFAULT_SITE_ORIGIN);

    setBffTestEnv({ SITE_ORIGIN: "https://everyinn.vn/" });
    assert.equal(getSiteOriginSync(), "https://everyinn.vn");
    assert.equal(await getSiteOrigin(), "https://everyinn.vn");
    assert.equal(robots().sitemap, "https://everyinn.vn/sitemap.xml");
    const entries = sitemap();
    assert.equal(entries[0]?.url, "https://everyinn.vn");
    assert.ok(entries.some((e) => e.url === "https://everyinn.vn/room/signature-102"));
  });

  it("validates tracking IDs strictly and rejects malformed script-injection values", async () => {
    assert.deepEqual(
      parseTrackingConfig({
        GOOGLE_ADS_ID: "AW-18651590715",
        GOOGLE_ADS_PAGEVIEW_SEND_TO: "AW-18651590715/HpezCPuV5tIdELvg4r1F",
        GA4_MEASUREMENT_ID: "G-ABC1234567",
      }),
      {
        adsId: "AW-18651590715",
        pageviewSendTo: "AW-18651590715/HpezCPuV5tIdELvg4r1F",
        ga4Id: "G-ABC1234567",
      },
    );

    // Mismatched send_to prefix or injection attempt -> rejected to null
    assert.deepEqual(
      parseTrackingConfig({
        GOOGLE_ADS_ID: "AW-18651590715",
        GOOGLE_ADS_PAGEVIEW_SEND_TO: "AW-999999999/HpezCPuV5tIdELvg4r1F",
        GA4_MEASUREMENT_ID: "G-123';alert(1);//",
      }),
      { adsId: "AW-18651590715", pageviewSendTo: null, ga4Id: null },
    );

    setBffTestEnv({ GOOGLE_ADS_ID: "", GA4_MEASUREMENT_ID: "" });
    assert.deepEqual(await getTrackingConfig(), { adsId: null, pageviewSendTo: null, ga4Id: null });
  });
});

describe("MKT-2: GoogleTag & lead click event classification + private route isolation", () => {
  it("classifies all 5 contact channels accurately", () => {
    assert.deepEqual(classifyContactHref(ZALO_URL), { event: "contact_zalo", channel: "zalo" });
    assert.deepEqual(classifyContactHref(WHATSAPP_URL), { event: "contact_whatsapp", channel: "whatsapp" });
    assert.deepEqual(classifyContactHref(HOTLINE_TEL), { event: "contact_phone", channel: "phone" });
    assert.deepEqual(classifyContactHref(MESSENGER_URL), { event: "contact_messenger", channel: "messenger" });
    assert.deepEqual(classifyContactHref(IG_URL), { event: "contact_instagram", channel: "instagram" });
    assert.equal(classifyContactHref("/#rooms"), null);
    assert.equal(classifyContactHref("https://maps.app.goo.gl/pVwBsHvNMaGWDGZz8"), null);
  });

  it("identifies private routes (/partner*, /nhan-phong/*) and excludes GoogleTag from them", () => {
    for (const p of ["/partner", "/partner/dat-phong", "/partner/don", "/nhan-phong/abcdefghijklmnopqrstuv"]) {
      assert.equal(isPrivateTrackingPath(p), true, p);
    }
    for (const p of ["/", "/room/signature-102", "/premier/s00", "/en", "/en/premier/s00"]) {
      assert.equal(isPrivateTrackingPath(p), false, p);
    }

    // GoogleTag, FloatingContact & RoomClassNavBar are mounted ONLY on public marketing pages, never in RootLayout or private pages
    assert.doesNotMatch(read("../src/app/layout.tsx"), /GoogleTag|FloatingContact|RoomClassNavBar/);
    for (const priv of [
      "../src/app/partner/layout.tsx",
      "../src/app/partner/page.tsx",
      "../src/app/nhan-phong/[key]/page.tsx",
    ]) {
      assert.doesNotMatch(read(priv), /GoogleTag|FloatingContact|RoomClassNavBar|googletagmanager/, priv);
    }
    for (const pub of [
      "../src/app/page.tsx",
      "../src/app/room/[id]/page.tsx",
      "../src/app/premier/[slug]/page.tsx",
      "../src/app/[locale]/page.tsx",
      "../src/app/[locale]/room/[id]/page.tsx",
      "../src/app/[locale]/premier/[slug]/page.tsx",
    ]) {
      const src = read(pub);
      assert.match(src, /<GoogleTag \/>/, pub);
      assert.match(src, /<FloatingContact/, pub);
      assert.match(src, /<RoomClassNavBar/, pub);
    }
    for (const policy of ["../src/app/chinh-sach/page.tsx", "../src/app/[locale]/policy/page.tsx"]) {
      assert.match(read(policy), /PolicyPageView/, policy);
    }
    assert.match(read("../src/components/PolicyPageView.tsx"), /<GoogleTag \/>/);
  });

  it("builds idempotent gtag script with AW config, secondary pageview conversion, optional GA4, and private guard", () => {
    const script = buildGtagInitScript({
      adsId: "AW-18651590715",
      pageviewSendTo: "AW-18651590715/HpezCPuV5tIdELvg4r1F",
      ga4Id: "G-TEST123456",
    });
    assert.match(script, /gtag\('config', "G-TEST123456"\);/);
    assert.match(script, /gtag\('config', "AW-18651590715"\);/);
    assert.match(script, /gtag\('event', 'conversion', \{ send_to: "AW-18651590715\/HpezCPuV5tIdELvg4r1F" \}\);/);
    assert.match(script, /window\.__eiTrackBound/);
    assert.match(script, /partner\|nhan-phong/);
    assert.match(script, /transport_type:\s*'beacon'/);
    assert.match(script, /t\.nodeType\s*===\s*3/);
    assert.match(script, /\},\s*true\);/);
    for (const ev of ["contact_zalo", "contact_whatsapp", "contact_phone", "contact_messenger", "contact_instagram"]) {
      assert.ok(script.includes(ev), ev);
    }
    assert.equal(buildGtagInitScript({ adsId: null, pageviewSendTo: null, ga4Id: null }), "");
  });
});

describe("MKT-1: Official contact channels, anchors, and Google Ads promise parity", () => {
  it("uses official business phone 0985 845 514 everywhere and contains zero stale phone or forbidden claims", () => {
    assert.equal(HOTLINE, "0985 845 514");
    assert.equal(HOTLINE_TEL, "tel:+84985845514");
    assert.equal(ZALO_URL, "https://zalo.me/0985845514");
    assert.match(WHATSAPP_URL, /^https:\/\/wa\.me\/84985845514\?text=/);

    const filesToScan = [
      "../src/data/contact.ts",
      "../src/data/branches.ts",
      "../src/data/premierRooms.ts",
      "../src/components/Header.tsx",
      "../src/components/Rooms.tsx",
      "../src/components/FloatingContact.tsx",
      "../src/components/RoomClassNavBar.tsx",
      "../src/components/RoomPricePanel.tsx",
      "../src/components/RoomBookingWidget.tsx",
      "../src/components/PriceNotes.tsx",
      "../src/components/Footer.tsx",
      "../src/components/HotelSchema.tsx",
    ];
    for (const rel of filesToScan) {
      const content = read(rel);
      assert.doesNotMatch(content, /0906\s*314\s*109|0906314109|84906314109/, `stale phone in ${rel}`);
      assert.doesNotMatch(content, /Parking on-site|Rẻ hơn Airbnb|Rẻ hơn Agoda|12 phút/i, `forbidden claim in ${rel}`);
      assert.doesNotMatch(content, /everyinn\.vn/, `hardcoded everyinn.vn in ${rel}`);
    }
  });

  it("preserves all 5 Google Ads anchors and renders synchronized amenities & policy copy", () => {
    const roomsSrc = read("../src/components/Rooms.tsx");
    const locSrc = read("../src/components/Location.tsx");
    assert.match(roomsSrc, /id="rooms"/);
    assert.match(roomsSrc, /id="class-premier"/);
    assert.match(roomsSrc, /id={`class-\$\{className\.toLowerCase\(\)\}`}/);
    assert.match(locSrc, /id="location"/);

    // Key ad-promise phrases verified on homepage #rooms
    for (const phrase of [
      "5 phút",
      "~10 phút",
      "~15 phút",
      "Gửi xe máy miễn phí",
      "Tự check-in 24/7",
      "Giặt sấy tự phục vụ miễn phí",
      "10% – 15%",
      "20%",
      "Co-Living",
      "Staycation",
      "15:00",
      "12:00",
    ]) {
      assert.ok(roomsSrc.includes(phrase), `missing "${phrase}" in Rooms.tsx`);
    }
  });

  it("MKT-1b: places SharedValueStrip right before Footer (not at top of #rooms), mobile class nav bar, and locale-aware right contact rail", () => {
    const roomsSrc = read("../src/components/Rooms.tsx");
    const homeSrc = read("../src/app/page.tsx");
    const floatSrc = read("../src/components/FloatingContact.tsx");
    const navSrc = read("../src/components/RoomClassNavBar.tsx");
    const cssSrc = read("../src/app/globals.css");

    // SharedValueStrip is NOT rendered inside default export Rooms()
    const roomsExportBody = roomsSrc.slice(roomsSrc.indexOf("export default function Rooms"));
    assert.doesNotMatch(roomsExportBody, /<SharedValueStrip/);

    // SharedValueStrip IS rendered at the bottom of Home right before Footer
    const roomsIdx = homeSrc.indexOf("<Rooms ");
    const perksIdx = homeSrc.indexOf("<SharedValueStrip");
    const footerIdx = homeSrc.indexOf("<Footer ");
    assert.ok(roomsIdx !== -1 && perksIdx !== -1 && footerIdx !== -1, "Rooms, SharedValueStrip, Footer present on Home");
    assert.ok(roomsIdx < perksIdx && perksIdx < footerIdx, "SharedValueStrip must appear after Rooms and right before Footer");

    // Mobile horizontal class nav bar: "Hạng phòng" + Premier (gated) / Signature / Haven
    assert.match(navSrc, /label = 'Hạng phòng'/);
    assert.match(navSrc, /class-premier/);
    assert.match(navSrc, /class-signature/);
    assert.match(navSrc, /class-haven/);
    assert.match(cssSrc, /@media \(min-width: 768px\)\s*\{\s*\.ei-class-bar\s*\{\s*display:\s*none;/);

    // Right-edge vertical circular contact rail stacked bottom -> up (column-reverse):
    // VI: Zalo -> Phone -> Messenger; Non-VI: WhatsApp -> Phone -> Instagram
    assert.match(cssSrc, /\.ei-float-contact\s*\{[\s\S]*?right:\s*12px;[\s\S]*?flex-direction:\s*column-reverse;/);
    const [viBranch, nonViBranch] = floatSrc.split(/\)\s*:\s*\(/);
    assert.ok(viBranch && nonViBranch, "FloatingContact branches by isVi");
    const zaloIdx = viBranch.indexOf("is-zalo");
    const phoneIdx = viBranch.indexOf("is-phone");
    const msgIdx = viBranch.indexOf("is-messenger");
    assert.ok(zaloIdx !== -1 && zaloIdx < phoneIdx && phoneIdx < msgIdx, "VI rail stacks Zalo -> Call -> Messenger bottom-up");
    assert.doesNotMatch(viBranch, /is-whatsapp/, "VI floating rail excludes WhatsApp");
    const enWaIdx = nonViBranch.indexOf("is-whatsapp");
    const enPhoneIdx = nonViBranch.indexOf("is-phone");
    const enIgIdx = nonViBranch.indexOf("is-ig");
    assert.ok(enWaIdx !== -1 && enWaIdx < enPhoneIdx && enPhoneIdx < enIgIdx, "Non-VI rail stacks WhatsApp -> Call -> Instagram bottom-up");
    assert.match(nonViBranch, /href=\{WHATSAPP_URL\}[\s\S]*?target="_blank"[\s\S]*?rel="noopener noreferrer"/, "Non-VI WhatsApp keeps target=_blank for iOS Safari beacon stability");
    assert.doesNotMatch(nonViBranch, /is-zalo|is-messenger/, "Non-VI floating rail excludes Zalo & Messenger");
  });
});
