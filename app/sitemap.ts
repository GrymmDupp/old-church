import type { MetadataRoute } from 'next'
import { getSitemapEntries } from '@/lib/data/beyond-the-veil'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = 'https://app.theoldchurchwiththepurpledoor.com'
  const { makerSlugs, productSlugs } = await getSitemapEntries()
  const now = new Date()

  return [
    { url: base + '/beyond-the-veil', lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    ...makerSlugs.map(slug => ({
      url: base + '/beyond-the-veil/makers/' + encodeURIComponent(slug),
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...productSlugs.map(slug => ({
      url: base + '/beyond-the-veil/p/' + encodeURIComponent(slug),
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
  ]
}
