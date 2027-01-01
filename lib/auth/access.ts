// Pure access rules, shared by middleware and tests. No imports on purpose.
//
// Clean break: every signed-in role has exactly one home and may only use its own area.
//   admin        -> /admin        (may also step into /community via "Leave My Office")
//   steward      -> /admin        (trimmed Steward Office; may step into /community via "Leave My Office")
//   couple       -> /dashboard    (only exists after the deposit is secured)
//   community    -> /community
//   vendor_guest -> /community    (shows only their assigned vendor gigs)
// Public: marketing pages, /login, /signup (signed-out only), /auth/*, and tokenized /guest/* /vendor/*.

// Same switch as lib/features.ts (kept inline so this file stays import-free for the route tests).
const weddingsEnv = process.env.NEXT_PUBLIC_WEDDINGS_ENABLED
export const WEDDINGS_ENABLED: boolean = weddingsEnv === undefined || weddingsEnv === '' ? false : weddingsEnv === 'true' || weddingsEnv === '1'

export type Role = 'admin' | 'steward' | 'couple' | 'community' | 'vendor_guest'

export const ROLES: Role[] = ['admin', 'steward', 'couple', 'community', 'vendor_guest']

export function roleHome(role: Role): string {
  switch (role) {
    case 'admin':
    case 'steward': return '/admin'
    case 'couple': return WEDDINGS_ENABLED ? '/dashboard' : '/unavailable'
    default: return '/community'
  }
}

const PROTECTED: { prefix: string; roles: Role[] }[] = [
  { prefix: '/admin', roles: ['admin', 'steward'] },
  { prefix: '/dashboard', roles: ['couple'] },
  { prefix: '/community', roles: ['community', 'vendor_guest', 'admin', 'steward'] },
]

// Exact /admin sub-areas a Steward is allowed to enter. Everything else under /admin is admin-only.
const STEWARD_ADMIN_PREFIXES = [
  '/admin/fundraisers',
  '/admin/messages',
  '/admin/feedback',
  '/admin/community-sources',
  '/admin/events',
  '/admin/shop',
  '/admin/youth',
]

export function isStewardAllowedAdminRoute(pathname: string): boolean {
  if (pathname === '/admin') return true
  return STEWARD_ADMIN_PREFIXES.some(p => under(pathname, p))
}

const SIGNED_OUT_ONLY = ['/login', '/signup']

function under(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(prefix + '/')
}

export type RouteDecision = { action: 'allow' } | { action: 'redirect'; to: string } | { action: 'notFound' }

const WEDDING_PREFIXES = ['/dashboard', '/guest', '/vendor', '/admin/bookings', '/admin/receipts', '/admin/calendar']
export function isWeddingRoute(pathname: string) {
  return WEDDING_PREFIXES.some(p => under(pathname, p))
}

/** role === null means signed out. */
export function decideRoute(pathname: string, role: Role | null): RouteDecision {
  if (!WEDDINGS_ENABLED) {
    if (isWeddingRoute(pathname)) return { action: 'notFound' }
    if (under(pathname, '/unavailable')) return role ? { action: 'allow' } : { action: 'redirect', to: '/login' }
  }
  if (under(pathname, '/guardian/confirm') || under(pathname, '/beyond-the-veil') || pathname === '/robots.txt' || pathname === '/sitemap.xml' || pathname === '/community/privacy' || pathname === '/offline' || pathname === '/manifest.webmanifest' || pathname === '/sw.js') return { action: 'allow' }
  const rule = PROTECTED.find(r => under(pathname, r.prefix))
  if (rule) {
    // Weddings off: couples have no wedding area, so protected areas send them to the notice page.
    if (!WEDDINGS_ENABLED && role === 'couple' && !rule.roles.includes('couple')) return { action: 'redirect', to: '/unavailable' }
    if (!role) return { action: 'redirect', to: '/login' }
    if (!rule.roles.includes(role)) return { action: 'redirect', to: roleHome(role) }
    if (role === 'steward' && under(pathname, '/admin') && !isStewardAllowedAdminRoute(pathname)) {
      return { action: 'redirect', to: '/admin' }
    }
    return { action: 'allow' }
  }
  if (role && SIGNED_OUT_ONLY.some(p => under(pathname, p))) {
    return { action: 'redirect', to: roleHome(role) }
  }
  return { action: 'allow' }
}
