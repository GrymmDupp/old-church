// Feature switches. Weddings are hidden for now (owner request, 2026-12-15):
// the app is community-only until this is turned back on.
// Turn weddings back on: set NEXT_PUBLIC_WEDDINGS_ENABLED=true (Vercel env + redeploy),
// or change the default in lib/auth/access.ts to true. No code or database was removed.
export { WEDDINGS_ENABLED } from './auth/access'

// Root & Rede is hidden from the community app for now (owner decision via Purple Door Database Keeper, 2026-12-19).
// Set to true to show the Root and Rede sections, search results and links again. Nothing was deleted.
export const ROOT_AND_REDE_ENABLED = false

// The Elder Guild "Note" (member count and who leads it) is not shown publicly (owner decision, 2026-12-19).
// The text stays in the Codex data; set to true to show it again.
export const ELDER_GUILD_NOTE_PUBLIC = false
