import { NextResponse } from 'next/server'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from '@/lib/data/source'
import { BETA_WELCOME_COOKIE, BETA_WELCOME_META_KEY } from '@/lib/community/beta-welcome'

export const dynamic = 'force-dynamic'

// Marks the Beta Welcome as seen for the signed-in member by setting
// user_metadata.beta_welcome_seen = true (no database migration needed). A first-party cookie mirrors
// the flag so /auth/continue can honour it even if the metadata write fails (the browser also keeps a
// localStorage fallback).
export async function POST() {
  const done = (body: Record<string, unknown>) => {
    const res = NextResponse.json({ ok: true, ...body })
    res.cookies.set(BETA_WELCOME_COOKIE, '1', { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', httpOnly: true })
    return res
  }

  if (dataSource() === 'mock') return done({ demo: true })

  const sb = createServerSupabase()
  if (!sb) return done({ demo: true })
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return NextResponse.json({ ok: false, message: 'Please sign in.' }, { status: 401 })

  if (user.user_metadata?.[BETA_WELCOME_META_KEY] === true) return done({ saved: true })
  const { error } = await sb.auth.updateUser({ data: { [BETA_WELCOME_META_KEY]: true } })
  return done({ saved: !error })
}
