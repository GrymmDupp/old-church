import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { decideRoute, type Role } from '@/lib/auth/access'

// Role-based route guard. Active only when Supabase is fully configured
// (URL + anon key + service role key), the same condition the data layer uses to leave demo mode.
// In demo mode there are no accounts, so routes are open for local development.
export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anon || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.next()

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-pathname', request.nextUrl.pathname)
  let response = NextResponse.next({ request: { headers: requestHeaders } })
  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request: { headers: requestHeaders } })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })

  const { data: { user } } = await supabase.auth.getUser()
  let role: Role | null = null
  let pendingMinor = false
  if (user) {
    const { data } = await supabase.from('profiles').select('role, is_minor, guardian_status').eq('user_id', user.id).maybeSingle()
    // No profile row means something went wrong: fall back to the least-privileged role.
    role = (data?.role as Role | undefined) ?? 'community'
    pendingMinor = Boolean(data?.is_minor) && data?.guardian_status !== 'confirmed'
  }

  // Unconfirmed minors (ages 14-17 waiting for guardian confirmation) may only view /waiting-for-guardian or sign out.
  if (pendingMinor) {
    const p = request.nextUrl.pathname
    if (p.startsWith('/community') || p === '/auth/continue' || p === '/login' || p === '/signup') {
      const to = request.nextUrl.clone()
      to.pathname = '/waiting-for-guardian'
      to.search = ''
      const redirect = NextResponse.redirect(to)
      response.cookies.getAll().forEach(c => redirect.cookies.set(c))
      return redirect
    }
  } else if (user && request.nextUrl.pathname === '/waiting-for-guardian') {
    const to = request.nextUrl.clone()
    to.pathname = '/community'
    to.search = ''
    const redirect = NextResponse.redirect(to)
    response.cookies.getAll().forEach(c => redirect.cookies.set(c))
    return redirect
  }

  // Old shop-admin bookmark. Signed-in visitors are sent into the Beyond the Veil shop admin,
  // which checks shop-admin access itself. Other /admin routes stay closed to shop admins.
  if (user && request.nextUrl.pathname === '/admin/shop') {
    const to = request.nextUrl.clone()
    to.pathname = '/beyond-the-veil/admin'
    to.search = ''
    const redirect = NextResponse.redirect(to)
    response.cookies.getAll().forEach(c => redirect.cookies.set(c))
    return redirect
  }

  const decision = decideRoute(request.nextUrl.pathname, role)
  if (decision.action === 'notFound') {
    // Weddings hidden: wedding routes answer 404 (rewrite to a path that does not exist).
    const missing = request.nextUrl.clone()
    missing.pathname = '/_hidden'
    missing.search = ''
    const rewritten = NextResponse.rewrite(missing, { status: 404 })
    response.cookies.getAll().forEach(c => rewritten.cookies.set(c))
    return rewritten
  }
  if (decision.action === 'redirect') {
    const to = request.nextUrl.clone()
    to.pathname = decision.to
    to.search = ''
    const preview = '/community/codex/preview/living-page'
    if (!user && decision.to === '/login' && (request.nextUrl.pathname === preview || request.nextUrl.pathname.startsWith(preview + '/'))) {
      to.searchParams.set('next', preview)
      const redirect = NextResponse.redirect(to)
      redirect.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive')
      redirect.headers.set('Cache-Control', 'private, no-store')
      response.cookies.getAll().forEach(c => redirect.cookies.set(c))
      return redirect
    }
    const redirect = NextResponse.redirect(to)
    response.cookies.getAll().forEach(c => redirect.cookies.set(c))
    return redirect
  }
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|community/scenes/beyond-the-veil/boutique-walkthrough[.]mp4$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
}
