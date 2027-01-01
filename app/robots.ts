import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/beyond-the-veil', '/beyond-the-veil/'],
        disallow: ['/admin', '/api', '/community', '/dashboard', '/guest', '/vendor'],
      },
    ],
    sitemap: 'https://app.theoldchurchwiththepurpledoor.com/sitemap.xml',
  }
}
