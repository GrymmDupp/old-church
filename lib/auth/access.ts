// Pure access rules, shared by middleware and tests. No imports on purpose.
//
// Clean break: every signed-in role has exactly one home and may only use its own area.
//   admin        -> /admin
//   couple       -> /dashboard        (only exists after the deposit is secured)
//   community    -> /community
//   vendor_guest -> /community        (shows only their assigned vendor gigs)
// Public: marketing pages, /login, /signup (signed-out only), /auth/*, and tokenized /guest/* /vendor/*.

export type Role = 'admin' | 'couple' | 'community' | 'vendor_guest'

export const ROLES: Role[] = ['admin', 'couple', 'community', 'vendor_guest']

export function roleHome(role: Role): string {
  switch (role) {
    case 'admin': return '/admin'
    case 'couple': return '/dashboard'
    default: return '/community'
  }
}

const PROTECTED: { prefix: string; roles: Role[] }[] = [
  { prefix: '/admin', roles: ['admin'] },
  { prefix: '/dashboard', roles: ['couple'] },
  { prefix: '/community', roles: ['community', 'vendor_guest'] },
]

const SIGNED_OUT_ONLY = ['/login', '/signup']

function under(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(prefix + '/')
}

export type RouteDecision = { action: 'allow' } | { action: 'redirect'; to: string }

/** role === null means signed out. */
export function decideRoute(pathname: string, role: Role | null): RouteDecision {
  const rule = PROTECTED.find(r => under(pathname, r.prefix))
  if (rule) {
    if (!role) return { action: 'redirect', to: '/login' }
    if (!rule.roles.includes(role)) return { action: 'redirect', to: roleHome(role) }
    return { action: 'allow' }
  }
  if (role && SIGNED_OUT_ONLY.some(p => under(pathname, p))) {
    return { action: 'redirect', to: roleHome(role) }
  }
  return { action: 'allow' }
}
