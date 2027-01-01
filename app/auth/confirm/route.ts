import { NextResponse, type NextRequest } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

// Email links (sign-up confirmation, couple invitation, password recovery) land here.
// Supabase email templates should link to:
//   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite   (invite template)
//   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup   (confirm template)
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const code = searchParams.get('code')
  const to = request.nextUrl.clone()
  to.search = ''

  const sb = createServerSupabase()
  if (!sb) { to.pathname = '/login'; return NextResponse.redirect(to) }

  let ok = false
  if (tokenHash && type) {
    const { error } = await sb.auth.verifyOtp({ type, token_hash: tokenHash })
    ok = !error
  } else if (code) {
    const { error } = await sb.auth.exchangeCodeForSession(code)
    ok = !error
  }
  // Invited couples and password recoveries choose a password first.
  to.pathname = !ok ? '/login' : type === 'invite' || type === 'recovery' ? '/auth/set-password' : '/auth/continue'
  if (!ok) to.search = '?error=confirm'
  return NextResponse.redirect(to)
}
