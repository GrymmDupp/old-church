import { NextResponse, type NextRequest } from 'next/server'
import { getSession } from '@/lib/auth/session'
import { roleHome } from '@/lib/auth/access'

export const dynamic = 'force-dynamic'

// Post-login landing: send each role to its own home.
export async function GET(request: NextRequest) {
  const session = await getSession()
  const to = request.nextUrl.clone()
  to.search = ''
  to.pathname = session ? roleHome(session.role) : '/login'
  return NextResponse.redirect(to)
}
