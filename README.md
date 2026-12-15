# Old Church App — Wedding Client Management

Lean system for The Old Church with the Purple Door.

## Access model
- Public website: advertising
- Couple app: only after deposit secured
- Guest share link: venue info, parking, rules, photo upload
- Vendor view: expectations and logistics
- Owner: intake, five-stage tracker, automated receipt + Calendar

## Current prototype (local)
- `/dashboard` — couple view (mock data)
- `/admin` — intake form
- `/guest/[token]` — guest page with photo upload stub
- `/vendor/[token]` — vendor expectations

Next: connect real Supabase records, email receipts, Google Calendar milestones, and live photo storage.
