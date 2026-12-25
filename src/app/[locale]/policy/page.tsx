import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import PolicyPageView from '../../../components/PolicyPageView';
import { getDictionary } from '../../../i18n/dictionaries';
import { getLocaleDef, isNonDefaultLocale } from '../../../i18n/locales';
import { buildLocaleAlternates } from '../../../i18n/urls';
import { branch2Enabled, roomPricingEnabled } from '../../../lib/server/bff';
import { getSiteOrigin } from '../../../lib/server/siteOrigin';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isNonDefaultLocale(locale)) {
    return { title: 'Not Found | Every Inn', robots: { index: false } };
  }
  const dict = getDictionary(locale);
  const localeDef = getLocaleDef(locale);
  const origin = await getSiteOrigin();

  return {
    title: dict.meta.policyTitle,
    description: dict.meta.policyDescription,
    alternates: buildLocaleAlternates('/chinh-sach', locale),
    openGraph: {
      type: 'website',
      title: dict.meta.policyTitle,
      description: dict.meta.policyDescription,
      url: `${origin}/${locale}/policy`,
      locale: localeDef.ogLocale,
      siteName: 'Every Inn',
    },
  };
}

export default async function LocalizedPolicyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isNonDefaultLocale(locale)) {
    notFound();
  }
  const [branch2On, roomPricingOn] = await Promise.all([branch2Enabled(), roomPricingEnabled()]);
  return (
    <PolicyPageView
      locale={locale}
      bookingOn={false}
      roomPricingOn={roomPricingOn}
      branch2On={branch2On}
    />
  );
}
