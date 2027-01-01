import { NextResponse, type NextRequest } from 'next/server'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const EZINE_ALLOWLIST: Record<string, { filename: string; downloadName: string }> = {
  'samhain-2025': {
    filename: 'samhain-2025.pdf',
    downloadName: 'purple-door-ezine-samhain-2025.pdf',
  },
  'jan-feb-2026-spark-and-slumber': {
    filename: 'jan-feb-2026-spark-and-slumber.pdf',
    downloadName: 'purple-door-ezine-jan-feb-2026-spark-and-slumber.pdf',
  },
  'mar-apr-2026-bud-and-balance': {
    filename: 'mar-apr-2026-bud-and-balance.pdf',
    downloadName: 'purple-door-ezine-mar-apr-2026-bud-and-balance.pdf',
  },
  'may-jun-2026-flame-and-flourish': {
    filename: 'may-jun-2026-flame-and-flourish.pdf',
    downloadName: 'purple-door-ezine-may-jun-2026-flame-and-flourish.pdf',
  },
}

const SIGNED_URL_TTL_SECONDS = 600 // 10 minutes

/**
 * Authenticated redirect to a short-lived signed URL in the private ezine-issues bucket.
 * Supports ?download=1 for Content-Disposition: attachment downloads.
 * Couples, vendor-only accounts, and signed-out visitors are denied.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { slug: string } },
) {
  const entry = Object.prototype.hasOwnProperty.call(EZINE_ALLOWLIST, params.slug)
    ? EZINE_ALLOWLIST[params.slug]
    : undefined
  if (!entry) {
    return NextResponse.json({ ok: false, message: 'We couldn’t find that issue. Please go back and try again.' }, { status: 404 })
  }

  const sb = createServerSupabase()
  if (!sb) {
    return NextResponse.json({ ok: false, message: 'Storage is unavailable.' }, { status: 503 })
  }

  const { data: { user }, error: authErr } = await sb.auth.getUser()
  if (authErr || !user) {
    return NextResponse.json({ ok: false, message: 'Sign in required.' }, { status: 403 })
  }

  const [{ data: isParticipant, error: pErr }, { data: isAdmin, error: aErr }] = await Promise.all([
    sb.rpc('is_community_participant'),
    sb.rpc('is_admin'),
  ])

  if (pErr || aErr || (isParticipant !== true && isAdmin !== true)) {
    return NextResponse.json(
      { ok: false, message: 'Community membership required.' },
      { status: 403 },
    )
  }

  const wantDownload = request.nextUrl.searchParams.get('download') === '1'
  const { data, error } = await sb.storage
    .from('ezine-issues')
    .createSignedUrl(
      entry.filename,
      SIGNED_URL_TTL_SECONDS,
      wantDownload ? { download: entry.downloadName } : undefined,
    )

  if (error || !data?.signedUrl) {
    return NextResponse.json(
      { ok: false, message: 'Unable to open issue PDF right now.' },
      { status: 502 },
    )
  }

  return NextResponse.redirect(data.signedUrl, {
    status: 302,
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
