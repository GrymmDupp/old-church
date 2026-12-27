import { NextResponse, type NextRequest } from 'next/server'
import { getSession } from '@/lib/auth/session'
import { roleHome } from '@/lib/auth/access'
import { createServerSupabase } from '@/lib/supabase/server'
import { BETA_WELCOME_COOKIE, BETA_WELCOME_META_KEY } from '@/lib/community/beta-welcome'

export const dynamic = 'force-dynamic'

// Post-login landing: send each role to its own home.
// Community members who have not yet seen the Beta Welcome land on /community/welcome first.
export async function GET(request: NextRequest) {
  const session = await getSession()
  const to = request.nextUrl.clone()
  to.search = ''
  to.pathname = session ? roleHome(session.role) : '/login'

  if (session && session.role === 'community' && request.cookies.get(BETA_WELCOME_COOKIE)?.value !== '1') {
    const sb = createServerSupabase()
    const user = sb ? (await sb.auth.getUser()).data.user : null
    if (user && user.user_metadata?.[BETA_WELCOME_META_KEY] !== true) {
      to.pathname = '/community/welcome'
    }
  }
  return NextResponse.redirect(to)
}
