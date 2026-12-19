// Route checks while weddings are hidden (WEDDINGS_ENABLED = false, the default).
import { decideRoute, roleHome } from '../../lib/auth/access.ts'
let pass = 0, fail = 0
const check = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want))) }
const allow = { action: 'allow' }
const to = p => ({ action: 'redirect', to: p })
const notFound = { action: 'notFound' }
check('admin home', roleHome('admin'), '/admin')
check('couple home is the notice page', roleHome('couple'), '/unavailable')
check('community home', roleHome('community'), '/community')
check('vendor_guest home', roleHome('vendor_guest'), '/community')
for (const p of ['/dashboard', '/guest/abc', '/vendor/abc', '/admin/bookings/1', '/admin/receipts/x', '/admin/calendar'])
  for (const r of [null, 'admin', 'couple', 'community', 'vendor_guest'])
    check('weddings hidden: ' + p + ' is 404 for ' + r, decideRoute(p, r), notFound)
check('signed out blocked from /admin', decideRoute('/admin', null), to('/login'))
check('signed out blocked from /community', decideRoute('/community', null), to('/login'))
check('signed out blocked from /unavailable', decideRoute('/unavailable', null), to('/login'))
check('couple -> /unavailable', decideRoute('/unavailable', 'couple'), allow)
check('couple blocked from /admin', decideRoute('/admin', 'couple'), to('/unavailable'))
check('couple blocked from /community', decideRoute('/community', 'couple'), to('/unavailable'))
check('couple on /login -> notice page', decideRoute('/login', 'couple'), to('/unavailable'))
check('admin -> /admin', decideRoute('/admin/chat', 'admin'), allow)
check('community -> /community', decideRoute('/community/guilds', 'community'), allow)
check('vendor_guest -> /community', decideRoute('/community', 'vendor_guest'), allow)
check('community blocked from /admin', decideRoute('/admin', 'community'), to('/community'))
check('community blocked from /admin/feedback', decideRoute('/admin/feedback', 'community'), to('/community'))
check('signed out blocked from /admin/feedback', decideRoute('/admin/feedback', null), to('/login'))
check('admin -> /admin/feedback', decideRoute('/admin/feedback', 'admin'), allow)
for (const p of ['/community/library/submit', '/community/library/submit/abc', '/community/library/editor']) {
  check('community -> ' + p, decideRoute(p, 'community'), allow)
  check('signed out blocked from ' + p, decideRoute(p, null), to('/login'))
  check('couple blocked from ' + p, decideRoute(p, 'couple'), to('/unavailable'))
}
check('admin -> /admin/ezine', decideRoute('/admin/ezine', 'admin'), allow)
check('community blocked from /admin/ezine', decideRoute('/admin/ezine', 'community'), to('/community'))
check('signed out blocked from /admin/ezine', decideRoute('/admin/ezine', null), to('/login'))
check('community can use feedback API route (checked in handler)', decideRoute('/api/community/feedback', 'community'), allow)
for (const p of ['/community/start-here', '/community/intentions', '/community/sky', '/community/altar', '/community/settings/privacy']) {
  check('community -> ' + p, decideRoute(p, 'community'), allow)
  check('signed out blocked from ' + p, decideRoute(p, null), to('/login'))
  check('couple blocked from ' + p, decideRoute(p, 'couple'), to('/unavailable'))
}
for (const p of ['/', '/login', '/signup', '/auth/confirm', '/community/privacy', '/offline', '/manifest.webmanifest', '/sw.js'])
  check('signed out can open ' + p, decideRoute(p, null), allow)
check('community -> /community/sanctuary', decideRoute('/community/sanctuary', 'community'), allow)
check('signed out blocked from /community/sanctuary', decideRoute('/community/sanctuary', null), to('/login'))
check('couple blocked from /community/sanctuary', decideRoute('/community/sanctuary', 'couple'), to('/unavailable'))
check('community can use sanctuary settings API route (checked in handler)', decideRoute('/api/community/sanctuary/settings', 'community'), allow)

// Stage 4B routes: Working Table, Projects & Research Storage, and APIs
for (const path of ['/community/sanctuary/working-table', '/community/sanctuary/projects', '/community/sanctuary/storage']) {
  check('community -> ' + path, decideRoute(path, 'community'), allow)
  check('signed out blocked from ' + path, decideRoute(path, null), to('/login'))
  check('couple blocked from ' + path, decideRoute(path, 'couple'), to('/unavailable'))
}
for (const path of ['/api/community/sanctuary/working-tables', '/api/community/sanctuary/projects', '/api/community/sanctuary/compendium']) {
  check('community allowed on ' + path, decideRoute(path, 'community'), allow)
}
console.log('\n' + pass + ' passed, ' + fail + ' failed (weddings hidden; run NEXT_PUBLIC_WEDDINGS_ENABLED=true npm run test:routes for the wedding suite)')
process.exit(fail ? 1 : 0)
