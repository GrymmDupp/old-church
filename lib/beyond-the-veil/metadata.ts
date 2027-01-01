import type { Metadata } from 'next'

export const BTV_LOGO_ALT = 'Beyond the Veil — A Bewitching Bespoke Boutique'

export function btvSocialMetadata(title: string, description: string, path: string): Metadata {
  const image = { url: '/beyond-the-veil/og.png', width: 1200, height: 630, alt: BTV_LOGO_ALT }
  return {
    openGraph: {
      title,
      description,
      url: path,
      siteName: 'Beyond the Veil',
      type: 'website',
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  }
}
