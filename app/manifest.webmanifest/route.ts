import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { resolveHomeScreenStyle } from '@/lib/community/pwa'

export const dynamic = 'force-dynamic'

export async function GET() {
  const cookieStore = cookies()
  const v = resolveHomeScreenStyle(cookieStore.get('pd_hs')?.value)

  const manifest = {
    id: '/community',
    name: v.name,
    short_name: v.shortName,
    description: v.description,
    start_url: '/community?source=pwa',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    orientation: 'any',
    background_color: v.backgroundColor,
    theme_color: v.themeColor,
    lang: 'en-US',
    categories: ['lifestyle', 'books', 'education'],
    icons: [
      { src: `/pwa/icons/${v.iconPrefix}-192.png`, sizes: '192x192', type: 'image/png' },
      { src: `/pwa/icons/${v.iconPrefix}-512.png`, sizes: '512x512', type: 'image/png' },
      { src: `/pwa/icons/${v.iconPrefix}-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: v.neutral
      ? [
          { name: 'Today', short_name: 'Today', url: '/community/sky?source=shortcut' },
          { name: 'Notes', short_name: 'Notes', url: '/community/journal?source=shortcut' },
          { name: 'Reference', short_name: 'Reference', url: '/community/codex?source=shortcut' },
        ]
      : [
          {
            name: "Today's Sky & Wheel",
            short_name: 'Today',
            url: '/community/sky?source=shortcut',
            icons: [{ src: '/pwa/icons/shortcut-today-96.png', sizes: '96x96', type: 'image/png' }],
          },
          { name: 'Book of Shadows', short_name: 'Book', url: '/community/journal?source=shortcut' },
          { name: 'Compendium Search', short_name: 'Compendium', url: '/community/codex?source=shortcut' },
        ],
  }

  return NextResponse.json(manifest, {
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'private, no-store',
    },
  })
}
