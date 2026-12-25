import type { MetadataRoute } from 'next';
import { getSiteOriginSync } from '../lib/server/siteOrigin';

const PRIVATE = ['/partner', '/nhan-phong'];

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOriginSync();
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // PTN-P: the partner channel and the per-booking check-in links are private (also noindex on every page)
        disallow: PRIVATE,
      },
      {
        userAgent: [
          'Googlebot',
          'Google-Extended',
          'GPTBot',
          'OAI-SearchBot',
          'ClaudeBot',
          'PerplexityBot',
          'Applebot-Extended',
        ],
        allow: '/',
        disallow: PRIVATE,
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}
