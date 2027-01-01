import { readFile } from 'fs/promises'
import { join } from 'path'
import { livingPreviewAccess, LIVING_PREVIEW_PATH } from '@/lib/auth/living-compendium-preview'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const headers = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
}

export async function GET(request: Request) {
  const access = await livingPreviewAccess()
  if (access === 'signed_out') {
    const to = new URL('/login', request.url)
    to.searchParams.set('next', LIVING_PREVIEW_PATH)
    return new Response(null, { status: 307, headers: { ...headers, Location: to.pathname + to.search } })
  }
  if (access !== 'allowed') return new Response('Not found', { status: 404, headers })

  const html = await readFile(join(process.cwd(), 'private', 'living-compendium', 'prototype.html'), 'utf8')
  return new Response(html, {
    headers: {
      ...headers,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; sandbox allow-scripts",
    },
  })
}
