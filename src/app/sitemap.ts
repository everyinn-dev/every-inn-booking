import type { MetadataRoute } from 'next';
import { ROOMS } from '../data/rooms';
import { getSiteOriginSync } from '../lib/server/siteOrigin';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getSiteOriginSync();
  const roomUrls: MetadataRoute.Sitemap = ROOMS.map((room) => ({
    url: `${origin}/room/${room.id}`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [
    {
      url: origin,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    ...roomUrls,
  ];
}

