# Old Church App

One app for The Old Church with the Purple Door: the owner's wedding tracker, a small couple dashboard for booked couples, tokenized guest and vendor pages, and a separate **community** area (Purple Door Codex, guilds, events).

Next.js 14 (App Router) + Supabase. Branding follows the public site (purple and cream).

## Access model (the clean break)

There is one app and one sign-in page. Who you are decides where you land, and the areas never mix.

| Role | How the account is created | Lands on | Can see |
| --- | --- | --- | --- |
| `admin` (owner) | Listed in `public.admins` | `/admin` | Everything wedding-related: tracker, payments, receipts, calendar, vendors, documents, community source notes. **Not** members' private journals. |
| `couple` | **Only** by owner invite, **only** after a deposit is recorded (database trigger) | `/dashboard` | Their own booking: timeline at the church, balance, documents, guest and vendor share links. Not a general wedding planner. No community pages. |
| `community` | Self sign-up at `/signup` (always this role) | `/community` | Community content only: Codex, guilds, events, Soul Care Sunday, WytchCraft Night, Wheel of the Year, their own journal. Never any booking or couple data. |
| `vendor_guest` | A vendor-only account | `/community` | Only their vendor gigs. |
| guests, vendors (no account) | none | `/guest/[token]`, `/vendor/[token]` | The tokenized page for one booking. |

- A community sign-up can never become a couple, and a couple can never self-create an account. There is no automatic crossover.
- The **only** overlap is the vendor assignment: when a couple hires a community member (for example a musician), the owner links that member's community account to a vendor row on that one booking. The member then sees that gig (logistics only: couple names, date, ceremony time, load-in and notes, **no** payments, contact details or internal notes) under "My vendor gigs" on `/community`, and through their own vendor link.
- Client data lives in Supabase (database + private Storage), never Google Drive. Google is used only for email receipts (Gmail) and Calendar milestones.

### Where the break is enforced
1. **Database** (`supabase/migrations`): `profiles.role`, triggers that make `role = couple` impossible without an owner-invited auth user linked to a couple record with a deposit, vendor assignment limited to community/vendor accounts, RLS on every table, a `couple_bookings` view that leaves out internal notes, and community-only policies on `community_items`, `journal_entries` and `guild_memberships`.
2. **Middleware** (`middleware.ts` + pure rules in `lib/auth/access.ts`): role-based redirects after login and between areas.
3. **Pages**: server components re-check the role (for example the Codex pages refuse vendor-only accounts).
4. **No links** between the areas other than the vendor assignment.

## Routes
| Route | Who | Notes |
| --- | --- | --- |
| `/admin` | Owner | Five-stage tracker, intake, payments |
| `/admin/bookings/[id]` | Owner | Detail, payments and receipts, stage history, **vendors (incl. linking a community account)**, **documents upload**, share links |
| `/admin/receipts/[paymentId]` (+ `/html`) | Owner | Deposit receipt preview. Nothing is sent. |
| `/admin/calendar` | Owner | Calendar milestone stubs |
| `/admin/community-sources` | Owner | Where each public source page lives in the app, and conflicts between sources |
| `/dashboard` | Couple | Their booking tools (after deposit) |
| `/guest/[token]`, `/vendor/[token]` | Guests, vendors | Tokenized pages |
| `/login`, `/signup` | Everyone | Sign in; community-only sign-up |
| `/community` | Community | Home: today panel, coming up, sections, guild, (gigs) |
| `/community/soul-care-sunday`, `/wytchcraft-night`, `/wheel-of-the-year`, `/drumming-and-sound` | Community | Public-site copy merged with Codex data |
| `/community/events` | Community | Standing gatherings, Codex events, public calendar |
| `/community/guilds`, `/guilds/[id]` | Community | The 16 guilds, ranks, join/leave |
| `/community/codex`, `/codex/[shelf]`, `/codex/[shelf]/[entry]`, `/search` | Community | Codex library |
| `/community/journal` | Community | Private journal |

## Five-stage tracker (proposed defaults)
Inquiry, Tour, **Booked (deposit secured)**, Planning, Wedding/Complete. Names are proposed defaults the owner can rename (`STAGE_LABELS` in `lib/types/booking.ts`). Moving to Booked requires a recorded deposit and creates the couple record, the invite, and the share links. Every change is audited in `stage_history`.

## Community content and the Codex

The community foundation is live at **https://theoldchurch.grok.me/** ("Purple Door Codex"). **No source repository or API was found** (it is a static Vite/React site that ships its data inside its JavaScript bundle), so the app takes the *import the content as data* approach:

- `scripts/import-codex.mjs` reads the live site (read-only) and writes `data/community/codex/*.json` (1,761 entries across 18 shelves, 18 church events, the practices guide, guild shelf mapping). Refresh with `node scripts/import-codex.mjs`, review the diff, commit.
- `lib/community/codex.ts` is the typed reader. The app pages (`app/community/(codex)/...`) are new and styled to match the app; they link back to the live Codex.
- The Codex keeps the journal in browser storage. Here the journal and guild membership are per-member rows in Supabase (`journal_entries`, `guild_memberships`), readable only by that member (the owner cannot read journals). Members join as **apprentice**; the owner confirms higher ranks. Codex study tracking, "present the piece" and petitions are **not** ported.

Public Squarespace pages (`/community`, `/soul-care-sunday`, `/wytchcraftnight`, `/wheeloftheyear`) are copied verbatim into `lib/community/site.ts` with their images in `public/community/`. Their Google Calendar embeds are reused (read-only). Where the two sources disagree, the app does not pick a winner; see `SOURCE_NOTES` in that file or `/admin/community-sources`. Nothing was invented: the public Wheel page says its 2027 dates are on the banner image, which carries no readable dates, so none are shown.

## Same-domain routing (planned, no DNS changes made)
Target: **app.theoldchurchwiththepurpledoor.com** serves this app (for now it can run on a grok.me host). The Squarespace site stays at the apex/www as the public brochure.
- Add a CNAME for `app` pointing at the Next.js host (a DNS change the owner makes later; nothing was changed here).
- Set the Supabase Auth Site URL / redirect URLs to that host, and update the invite and confirmation email templates to use `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type={{ .Type }}` (the app's `/auth/confirm` route).
- One login page serves everyone; `/auth/continue` and the middleware send each role to its own home (`/admin`, `/dashboard`, `/community`).
- On the Squarespace site, "Sign in" and "Join the community" buttons point to the app host's `/login` and `/signup`. The old Codex host can redirect to `/community`.

## Database
Migrations in `supabase/migrations/` (additive, re-runnable):
1. `20261215160000_init_schema.sql`: bookings, payments (auto receipt numbers), couples (deposit-gated), stage history, vendors, share links, guest uploads, calendar milestones, RLS.
2. `20261215170000_share_link_token_display.sql`: raw token column so the owner can re-copy links.
3. `20261215180000_roles_community_documents.sql`: profiles and roles, guards, vendor assignment, `community_items`, `booking_documents`, `my_vendor_gigs`.
4. `20261215190000_community_journal_guilds.sql`: journal and guild membership (community-only).

## Running locally
```bash
npm install
cp .env.example .env.local   # optional; leave blank for demo mode
npm run dev
```
Without Supabase keys the app runs in **demo mode** on typed mock data (no sign-in; admin, community and gigs are all visible together, which is why demo mode is for local development only). With a Supabase project: apply the migrations in order, add the owner's auth user id to `public.admins`, optionally run `supabase/seed.sql` on a dev database only, and fill the three env vars. **No Supabase project has been created or touched for this app.**

Supabase Auth email templates must point to `/auth/confirm` (above) for invites and sign-up confirmation.

## Tests
- `npm run test:db`: access-model tests on in-process Postgres (PGlite): deposit gate, role guards, the clean break (couples read no community data, community members read no wedding data, vendor sees one gig), journal/guild policies.
- `npm run test:routes`: pure route rules for every role.
- `npm run test:content`: Codex snapshot and verbatim public-copy checks.
- `npx tsc --noEmit` and `npm run build`.

## Receipts and Calendar
`lib/email/receipt.ts` builds the HTML and plain-text deposit receipt. `lib/email/gmail.ts` is a stub that sends nothing (TODO: Gmail API, `gmail.send`). `lib/calendar/google.ts` is a logged stub (TODO: Calendar API, `calendar.events`).

## Not done yet
- Real Gmail sending and Calendar sync.
- Share-link management UI (revoke, expiry).
- Couple invite email depends on Supabase Auth email settings. Inviting an email that already has a community account fails by design; use a different email.
- Codex study tracking, petitions and offerings; a scheduled Codex refresh.

## Community resources and guilds (Google Drive imports, community side only)

Drive is read-only for this project. Nothing from these imports appears in couple, guest, vendor or admin wedding views (a static test enforces it).

| Source (Drive) | In the app | Refresh |
| --- | --- | --- |
| Sheet "Purple Door Data Base" (all tabs) + sheets "Word Mantras" and "Worts A-Z" | `/community/resources`, `/community/resources/[category]`, `/community/resources/[category]/[id]`; included in `/community/search` | Re-export the tabs into `data/community/drive/raw/`, then `node scripts/build-resources.mjs` |
| Sheet "what are the guilds" + Charm Quest docs | `/community/guilds`, `/community/guilds/[id]` | `node scripts/build-guilds.mjs` |

- Resources are searchable by title, summary, field text and intention links. Pick an intention to see the plants, stones, terms, moons, deities, colors, tools, trees and emotions the book ties to it.
- Plate images: the sheet references 60 original plates by Drive file id (`data/community/resources/plates.json`). The files could not be downloaded without link sharing, so entries show the public Wikipedia/Wikimedia photographs from the sheet, each with its source link. When plates are available, drop them in `data/community/art-src/` named by entry id; they appear automatically via `public/community/resources/<entry-id>.webp`.
- Guild sigil art: put `public/community/guilds/<guild-id>.webp` in place and rerun `node scripts/build-guilds.mjs`. Until then each guild shows a plain placeholder, never an invented sigil.
- `/admin/community-sources` lists Drive-vs-Codex differences, what was skipped on purpose, and the open image blocker.

### Event cards (Drive "Event Media Packs")

`/community/events` and `/community/events/[id]` merge the Codex calendar with the Drive event packs, matched **by date only** (`node scripts/build-events.mjs`; raw export in `data/community/drive/raw/event-packs-public.json`, which excludes the internal "05 - Details" run sheets and the ceremony script). Where the pack and the Codex disagree on title or time (Dec 20 today), both are shown and the difference is listed on `/admin/community-sources`. RSVP placeholders in the packs are never shown as links. Cover art stays in Drive for now (not downloadable by the app builder).

## Community Chat (members only)

Migration `20261215200000_community_chat.sql` adds `chat_channels` and `chat_messages` and seeds the **Soul Care Sundays** channel.

- **Access (RLS):** only profiles with role `community` and the owner (admin) can read or post. Couples and `vendor_guest` accounts have no policy; `anon` has no grants. Members delete their own messages; the owner can delete any message and manage channels. Messages cannot be edited.
- **Checks in the database:** 1–1000 characters, control characters stripped, author name stamped from the profile (a client cannot choose it), at most 5 messages per 30 seconds and 60 per hour per member. The same rules live in `lib/community/chat-rules.ts` for the demo store and tests.
- **Routes:** `/community/chat` (channels), `/community/chat/[channel]`; owner moderation at `/admin/chat` (the owner is not routed into `/community`).
- **Live updates:** when the Supabase keys are present the page subscribes to Realtime for the channel (RLS applies to the change feed); without keys (demo mode) it refreshes every 10 seconds and keeps messages in memory.
- Tests: `npm run test:db` covers every role (community, second member, couple, vendor_guest, owner, anon), spoofing, length and rate limits, and no-edit.

## Couple, guest and vendor views (wedding side)

- **Dashboard** (`/dashboard`, only after the deposit): your-day summary, church-day timeline (only the deposit date and ceremony time are real; everything else says "To be confirmed"), balance with progress bar and the full payments list (date, receipt, type, method, amount), documents, and **copyable guest and vendor links** with a note on what each audience sees.
- **Guest page** (`/guest/[token]`): address with a Maps link, parking, house rules and arrival (placeholders), photo upload. No payments or contact details.
- **Vendor page** (`/vendor/[token]`): date, ceremony time, address, venue size, load-in notes for that vendor, plus load-in, parking and building-care placeholders.
- **Venue facts** live in `lib/venue.ts`: only the public-site facts (101 Main Street, Horton, MI 49246; weddings of 36 to 50 guests) are stated as fact. Parking, house rules, arrival, load-in and building rules are `PLACEHOLDERS`, always rendered with a visible "To be confirmed" marker until the owner provides wording. A content test fails if the earlier unconfirmed claims reappear.

### Library, learning and journal prompts

- `/community/library`: the eZine "Published Issues" catalog (26 issues, titles and themes only; `node scripts/build-library.mjs`). Issues are a paid publication, so no text is copied and nothing is linked until an entry is marked `shared`.
- `/community/learning`: Charm Quest outlines (Herbalist, Astrology), the Root and Rede weekly rhythm labels, the Path Journal template.
- `/community/journal`: prompt links (today's Pause for Peace plus the Path Journal columns) pre-fill the entry box. Entries stay private.
- All of it is included in `/community/search` (filter chips: Resources, Guilds, Events, Library, Learning, Codex, Pages).
