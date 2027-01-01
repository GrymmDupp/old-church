import { NextResponse, type NextRequest } from 'next/server'
import { getSession } from '@/lib/auth/session'
import { roleHome } from '@/lib/auth/access'
import { createServerSupabase, createServiceSupabase } from '@/lib/supabase/server'
import { BETA_WELCOME_COOKIE, BETA_WELCOME_META_KEY } from '@/lib/community/beta-welcome'

export const dynamic = 'force-dynamic'

// Post-login landing: send each role to its own home.
// Community members who have not yet seen the Beta Welcome land on /community/welcome first.
export async function GET(request: NextRequest) {
  const session = await getSession()
  const to = request.nextUrl.clone()
  to.search = ''
  to.pathname = session ? roleHome(session.role) : '/login'
  const next = request.nextUrl.searchParams.get('next') || ''
  const cookieNext = decodeURIComponent(request.cookies.get('btv_claim_next')?.value || '')
  const candidate = next || cookieNext
  const safeNext = candidate.startsWith('/') && !candidate.startsWith('//') && !candidate.includes('\\') ? candidate : ''

  if (session && session.role === 'community') {
    const sb = createServerSupabase()
    const { data: prof } = sb
      ? await sb.from('profiles').select('is_minor, guardian_status').eq('user_id', session.userId).maybeSingle()
      : { data: null }
    if (prof?.is_minor && prof.guardian_status !== 'confirmed') {
      to.pathname = '/waiting-for-guardian'
      return NextResponse.redirect(to)
    }
    if (request.cookies.get(BETA_WELCOME_COOKIE)?.value !== '1') {
      const user = sb ? (await sb.auth.getUser()).data.user : null
      if (user && user.user_metadata?.[BETA_WELCOME_META_KEY] !== true) {
        to.pathname = '/community/welcome'
      }
    }
  }
  if (session && to.pathname !== '/waiting-for-guardian') {
    let makerId: string | null = null
    try {
      const service = createServiceSupabase()
      if (service) {
        const { data, error } = await service.rpc('btv_link_maker_owner_email', { p_user_id: session.userId })
        if (!error && typeof data === 'string') makerId = data
      }
    } catch {
      // Linking is best-effort and must never block sign-in.
    }
    // Keep backup claim links and admin destinations working.
    if (makerId && !safeNext.startsWith('/beyond-the-veil/claim/') &&
        !(safeNext && (session.role === 'admin' || session.role === 'steward'))) {
      to.pathname = '/beyond-the-veil/dashboard'
      return NextResponse.redirect(to)
    }
  }
  if (session && safeNext && to.pathname !== '/waiting-for-guardian') {
    const dest = new URL(safeNext, request.nextUrl.origin)
    const response = NextResponse.redirect(dest)
    if (safeNext.startsWith('/beyond-the-veil/claim/')) response.cookies.set('btv_claim_next', '', { path: '/', maxAge: 0 })
    return response
  }
  return NextResponse.redirect(to)
}
