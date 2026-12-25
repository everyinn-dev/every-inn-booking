import React from "react";
import type { Metadata } from "next";
import PolicyPageView from "@/components/PolicyPageView";
import { branch2Enabled, roomPricingEnabled, webBookingEnabled } from "@/lib/server/bff";
import { getSiteOrigin } from "@/lib/server/siteOrigin";
import { DICTIONARIES } from "@/i18n/dictionaries";
import { buildLocaleAlternates } from "@/i18n/urls";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const origin = await getSiteOrigin();
  return {
    title: DICTIONARIES.vi.meta.policyTitle,
    description: DICTIONARIES.vi.meta.policyDescription,
    alternates: buildLocaleAlternates("/chinh-sach", "vi"),
    openGraph: {
      title: DICTIONARIES.vi.meta.policyTitle,
      description: DICTIONARIES.vi.meta.policyDescription,
      url: `${origin}/chinh-sach`,
      type: "website",
      locale: "vi_VN",
      siteName: "Every Inn",
    },
  };
}

export default async function ChinhSachPage() {
  const [bookingOn, roomPricingOn, branch2On] = await Promise.all([
    webBookingEnabled(),
    roomPricingEnabled(),
    branch2Enabled(),
  ]);
  return <PolicyPageView locale="vi" bookingOn={bookingOn} roomPricingOn={roomPricingOn} branch2On={branch2On} />;
}
