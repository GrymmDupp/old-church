import { NextResponse, type NextRequest } from 'next/server'
import { createServerSupabase } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  const sb = createServerSupabase()
  if (sb) await sb.auth.signOut()
  const to = request.nextUrl.clone()
  to.pathname = '/login'
  to.search = ''
  return NextResponse.redirect(to, { status: 303 })
}
