// Route-guard rules (clean break between roles). Pure logic, no network.
// Usage: npm run test:routes   (Node 22.18+/24 runs the .ts import natively)
import { decideRoute, roleHome, WEDDINGS_ENABLED } from '../../lib/auth/access.ts'

if (!WEDDINGS_ENABLED) await import('./routes-hidden.mjs')
else {
let pass = 0, fail = 0
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  ok ? pass++ : fail++
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want)))
}
const allow = { action: 'allow' }
const to = p => ({ action: 'redirect', to: p })

// homes
check('admin home', roleHome('admin'), '/admin')
check('couple home', roleHome('couple'), '/dashboard')
check('community home', roleHome('community'), '/community')
check('vendor_guest home', roleHome('vendor_guest'), '/community')

// signed out
for (const p of ['/admin', '/admin/bookings/1', '/dashboard', '/community', '/community/journal', '/community/codex/plants'])
  check('signed out blocked from ' + p, decideRoute(p, null), to('/login'))
for (const p of ['/', '/login', '/signup', '/guest/abc', '/vendor/abc', '/auth/confirm'])
  check('signed out can open ' + p, decideRoute(p, null), allow)

// own areas
check('admin -> /admin', decideRoute('/admin/calendar', 'admin'), allow)
check('couple -> /dashboard', decideRoute('/dashboard', 'couple'), allow)
check('community -> /community', decideRoute('/community/guilds', 'community'), allow)
check('vendor_guest -> /community', decideRoute('/community', 'vendor_guest'), allow)

// clean break: cross-role routes redirect home
check('couple blocked from /community', decideRoute('/community', 'couple'), to('/dashboard'))
check('couple blocked from /community/codex/plants', decideRoute('/community/codex/plants', 'couple'), to('/dashboard'))
check('couple blocked from /community/journal', decideRoute('/community/journal', 'couple'), to('/dashboard'))
check('couple blocked from /admin', decideRoute('/admin', 'couple'), to('/dashboard'))
check('community blocked from /dashboard', decideRoute('/dashboard', 'community'), to('/community'))
check('community blocked from /admin', decideRoute('/admin', 'community'), to('/community'))
check('community blocked from /admin/feedback', decideRoute('/admin/feedback', 'community'), to('/community'))
check('admin -> /admin/feedback', decideRoute('/admin/feedback', 'admin'), allow)
check('community blocked from admin receipts', decideRoute('/admin/receipts/x', 'community'), to('/community'))
check('vendor_guest blocked from /dashboard', decideRoute('/dashboard', 'vendor_guest'), to('/community'))
check('vendor_guest blocked from /admin', decideRoute('/admin', 'vendor_guest'), to('/community'))
check('admin blocked from /dashboard', decideRoute('/dashboard', 'admin'), to('/admin'))
check('admin allowed on /community (Leave My Office)', decideRoute('/community', 'admin'), allow)

// signed-in users skip login/signup
check('community on /login -> home', decideRoute('/login', 'community'), to('/community'))
check('couple on /signup -> home', decideRoute('/signup', 'couple'), to('/dashboard'))
check('admin on /login -> home', decideRoute('/login', 'admin'), to('/admin'))

// lookalike prefixes are not protected areas
check('/communityfoo is public', decideRoute('/communityfoo', null), allow)
check('/administrator is public', decideRoute('/administrator', null), allow)

// tokenized links stay open for every role (they carry their own scoping)
for (const r of ['admin', 'couple', 'community', 'vendor_guest', null])
  check('token links open for ' + r, decideRoute('/vendor/tok', r), allow)

// Codex/community sub-routes: clean break for every role
for (const path of ['/community/codex', '/community/guilds/guilds-eco-guild', '/community/journal', '/community/search', '/community/events', '/community/wheel-of-the-year', '/community/resources', '/community/resources/plants/plants-rose', '/community/guilds', '/community/library', '/community/learning', '/community/chat', '/community/chat/soul-care-sundays'])
  check('couple blocked from ' + path, decideRoute(path, 'couple'), to('/dashboard'))
for (const path of ['/community/codex', '/community/journal', '/community/guilds', '/community/resources', '/community/chat'])
  check('admin allowed on ' + path + ' (Leave My Office)', decideRoute(path, 'admin'), allow)
for (const path of ['/community/codex', '/community/journal', '/community/soul-care-sunday', '/community/resources', '/community/chat'])
  check('signed-out blocked from ' + path, decideRoute(path, null), to('/login'))
for (const path of ['/community/resources', '/community/resources/plants', '/community/search', '/community/chat', '/community/chat/soul-care-sundays', '/community/library', '/community/learning'])
  check('community allowed on ' + path, decideRoute(path, 'community'), allow)
for (const path of ['/community/resources', '/community/chat'])
  check('vendor_guest sent home from ' + path + ' stays in /community', decideRoute(path, 'vendor_guest'), allow)
check('community blocked from /admin/chat (moderation is owner-only)', decideRoute('/admin/chat', 'community'), to('/community'))
check('couple blocked from /admin/chat', decideRoute('/admin/chat', 'couple'), to('/dashboard'))
check('vendor_guest blocked from /admin/chat', decideRoute('/admin/chat', 'vendor_guest'), to('/community'))
check('admin allowed on /admin/chat', decideRoute('/admin/chat', 'admin'), allow)
check('community allowed on /community/journal', decideRoute('/community/journal', 'community'), allow)
check('community blocked from /admin/community-sources', decideRoute('/admin/community-sources', 'community'), to('/community'))
check('couple blocked from /admin/community-sources', decideRoute('/admin/community-sources', 'couple'), to('/dashboard'))


// Stage 3A routes: Guild Learning Hub, Leader Review Queue, Free Ancestor Core, Admin Guild Review
for (const path of ['/community/guilds/guilds-herbalist-guild/learn', '/community/guilds/review', '/community/ancestors']) {
  check('community allowed on ' + path, decideRoute(path, 'community'), allow)
  check('couple blocked from ' + path, decideRoute(path, 'couple'), to('/dashboard'))
  check('signed-out blocked from ' + path, decideRoute(path, null), to('/login'))
}
check('admin allowed on /admin/guilds', decideRoute('/admin/guilds', 'admin'), allow)
check('community blocked from /admin/guilds', decideRoute('/admin/guilds', 'community'), to('/community'))
check('couple blocked from /admin/guilds', decideRoute('/admin/guilds', 'couple'), to('/dashboard'))
check('vendor_guest blocked from /admin/guilds', decideRoute('/admin/guilds', 'vendor_guest'), to('/community'))


// Stage 4A routes: The Sanctuary & settings API
check('community allowed on /community/sanctuary', decideRoute('/community/sanctuary', 'community'), allow)
check('couple blocked from /community/sanctuary', decideRoute('/community/sanctuary', 'couple'), to('/dashboard'))
check('signed-out blocked from /community/sanctuary', decideRoute('/community/sanctuary', null), to('/login'))
check('community can use sanctuary settings API route (checked in handler)', decideRoute('/api/community/sanctuary/settings', 'community'), allow)


// Stage 4B routes: Working Table, Projects & Research Storage, and APIs
for (const path of ['/community/sanctuary/working-table', '/community/sanctuary/projects', '/community/sanctuary/storage']) {
  check('community allowed on ' + path, decideRoute(path, 'community'), allow)
  check('couple blocked from ' + path, decideRoute(path, 'couple'), to('/dashboard'))
  check('signed-out blocked from ' + path, decideRoute(path, null), to('/login'))
}
for (const path of ['/api/community/sanctuary/working-tables', '/api/community/sanctuary/projects', '/api/community/sanctuary/compendium']) {
  check('community allowed on ' + path, decideRoute(path, 'community'), allow)
}


// Steward role route guards
for (const path of ['/admin', '/admin/fundraisers', '/admin/messages', '/admin/feedback', '/admin/community-sources', '/admin/events', '/community', '/community/fundraisers']) {
  check('steward allowed on ' + path, decideRoute(path, 'steward'), allow)
}
for (const path of ['/admin/guilds', '/admin/moderation', '/admin/chat', '/admin/ezine', '/admin/audio']) {
  check('steward redirected from admin-only ' + path, decideRoute(path, 'steward'), to('/admin'))
}
check('steward blocked from /dashboard', decideRoute('/dashboard', 'steward'), WEDDINGS_ENABLED ? to('/admin') : notFound)
check('steward blocked from /admin/bookings/123', decideRoute('/admin/bookings/123', 'steward'), WEDDINGS_ENABLED ? to('/admin') : notFound)

console.log('\n' + pass + ' passed, ' + fail + ' failed')
process.exit(fail ? 1 : 0)
}
