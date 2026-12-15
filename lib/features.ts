// Feature switches. Weddings are hidden for now (owner request, 2026-12-15):
// the app is community-only until this is turned back on.
// Turn weddings back on: set NEXT_PUBLIC_WEDDINGS_ENABLED=true (Vercel env + redeploy),
// or change the default in lib/auth/access.ts to true. No code or database was removed.
export { WEDDINGS_ENABLED } from './auth/access'
