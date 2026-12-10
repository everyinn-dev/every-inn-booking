import type { MetadataRoute } from 'next';

const PRIVATE = ['/partner', '/nhan-phong'];

export default function robots(): MetadataRoute.Robots {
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
    sitemap: 'https://everyinn.vn/sitemap.xml',
  };
}
