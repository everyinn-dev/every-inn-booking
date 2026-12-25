import type { MetadataRoute } from 'next';
import { ROOMS } from '../data/rooms';
import { NON_DEFAULT_LOCALE_CODES } from '../i18n/locales';
import { getSiteOriginSync } from '../lib/server/siteOrigin';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getSiteOriginSync();
  const now = new Date();

  const viRooms: MetadataRoute.Sitemap = ROOMS.map((room) => ({
    url: `${origin}/room/${room.id}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const intlEntries: MetadataRoute.Sitemap = NON_DEFAULT_LOCALE_CODES.flatMap((loc) => [
    {
      url: `${origin}/${loc}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${origin}/${loc}/policy`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    ...ROOMS.map((room) => ({
      url: `${origin}/${loc}/room/${room.id}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ]);

  return [
    {
      url: origin,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    {
      url: `${origin}/chinh-sach`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    ...viRooms,
    ...intlEntries,
  ];
}
