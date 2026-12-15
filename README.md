# Old Church App — Wedding Client Management

Lean system for The Old Church with the Purple Door.

## Access model
- Public website: advertising
- Couple app: only after deposit secured
- Guest share link: venue info, parking, rules, photo upload
- Vendor view: expectations and logistics
- Owner: intake, five-stage tracker, automated receipt + Calendar
- The app is strictly for coordinating time at the church, not a general wedding planner.
- Client data lives in Supabase (database + Storage), never Google Drive.
- Google is used only for email receipts (Gmail) and Calendar milestones.

## Routes
| Route | Who | Notes |
| --- | --- | --- |
| `/admin` | Owner | Five-stage Kanban tracker, record payments, intake for new inquiries |
| `/admin/bookings/[id]` | Owner | Booking detail, payments + receipts, stage history, share links |
| `/admin/receipts/[paymentId]` | Owner | Deposit receipt email preview (HTML + plain text). Nothing is sent. |
| `/admin/receipts/[paymentId]/html` | Owner | Raw HTML receipt |
| `/admin/calendar` | Owner | Calendar milestone stubs (logged only) |
| `/dashboard` | Couple | Their booking, payments, share links (after deposit) |
| `/guest/[token]` | Guests | Tokenized link: venue info, parking, rules, photo upload |
| `/vendor/[token]` | Vendors | Tokenized link: event basics, expectations, vendor notes |
| `/login` | Owner / couple | Sign in only; no public sign-up |

## Five-stage tracker (proposed defaults)
Stage names are **proposed defaults**; the owner can rename them. Keys live in the `booking_stage` enum (`supabase/migrations`) and labels in `lib/types/booking.ts` (`STAGE_LABELS`).

1. **Inquiry**
2. **Tour**
3. **Booked (deposit secured)** — requires a recorded deposit; creates the couple record and triggers the couple account invite
4. **Planning**
5. **Wedding / Complete**

Every stage change is written to `stage_history` by a database trigger.

## Deposit gate
- A `couples` row (the link between a booking and a Supabase auth user) can only be inserted once a `deposit` payment exists for that booking (trigger).
- Moving a booking to Booked, Planning or Complete requires a recorded deposit (trigger).
- Couples can read their booking only through the `couple_bookings` view, and only while a deposit exists and the stage is Booked or later. The view leaves out admin-only internal notes.

## Database
Migrations are in `supabase/migrations/` (additive only):

| Table | Purpose |
| --- | --- |
| `admins` | Owner user ids with full access |
| `bookings` | One row per couple/event, current `stage` |
| `payments` | Deposits, balance, add-ons, refunds; auto receipt numbers `OC-YYYY-0001` |
| `couples` | Booking ↔ auth user, invite status (deposit-gated) |
| `stage_history` | Tracker audit trail |
| `vendors` | Vendors per booking, logistics notes |
| `share_links` | Guest/vendor tokens (SHA-256 `token_hash` for lookup, `token` for re-copying), `expires_at`, `revoked_at` |
| `guest_uploads` | Guest photo metadata; files in private Storage bucket `guest-photos` (`<booking_id>/...`) |
| `calendar_milestones` | Milestones and their Google event ids (for later sync) |

RLS is enabled on every table:
- **Admin**: full access when `auth.uid()` is in `admins`.
- **Couple**: read own booking (via `couple_bookings`), own couple row, own payments, own guest uploads and own folder in `guest-photos`.
- **Guest / vendor**: no database access. Share tokens are resolved server-side with the service role (`lib/data/shares.ts`), checking audience, expiry and revocation.
- `anon` has no table grants.

## Running locally
```bash
npm install
cp .env.example .env.local   # optional; leave blank for demo mode
npm run dev
```
Without Supabase keys the app runs in **demo mode** on typed mock data (`lib/mock/store.ts`, same records as `supabase/seed.sql`). Admin pages are open in demo mode for local development only.

With a Supabase project:
1. Apply `supabase/migrations/*.sql` in order (Supabase CLI `supabase db push`, or paste into the SQL editor).
2. Optionally run `supabase/seed.sql` on a local/dev database only.
3. Add the owner's auth user id to `public.admins`.
4. Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

## Receipts
`lib/email/receipt.ts` builds a branded HTML + plain-text receipt from a payment and its booking. Sending goes through `lib/email/gmail.ts`, currently a stub that sends nothing (TODO: Gmail API with OAuth, `gmail.send` scope).

## Google Calendar
`lib/calendar/google.ts` defines the milestone adapter (tour, deposit due, final payment, rehearsal, wedding day) with a no-op/log implementation (TODO: Calendar API with OAuth, `calendar.events` scope).

## Not done yet
- Share-link management UI (create, revoke, set expiry) — links are created automatically when a booking reaches Booked.
- Couple invite email depends on Supabase Auth email settings.
- Real Gmail sending and Calendar sync.
