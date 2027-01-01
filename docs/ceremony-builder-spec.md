# Automated Ceremony Builder: integration spec (APP-05)

Status: spec only. Nothing here is built or shown in the app.
Gate: `WEDDINGS_ENABLED` in `lib/features.ts` (re-exported from `lib/auth/access.ts`) stays `false`. Every route, nav link, and API handler for this module must check it and return the existing `/unavailable` redirect while it is false.
Date: 2026-12-31 (ET)

## 1. Purpose

Let a booked couple (the in-app `couple` role, after deposit) build their ceremony script by choosing options section by section, and let Gussy & Grymm review, edit, and finalize it from the Office. It replaces the "choose your own adventure" Google Docs that couples edit by hand today:

- "Ceremony Builder" (Drive `1HIHHVAXlE0j0r0F-4Q6eBDBt2P_W1wfD4nAnUdlHCQg`): 125 questions in sections, from the processional through the closing.
- "Pagan Ceremony Builder" (Drive `1m0-yJ1WD7Pj2Q27nBSQWBf4rDvCNi7MYKg2DkcUAtfU`): handfasting and vow-renewal version (invocation, narrative, handfasting vows, unity traditions such as the oathing stone and ring warming).

The officiant still writes and polishes the final script. The builder collects choices and notes; it does not generate final wording on its own.

Round Table reference: GROK_FIX_QUEUE APP-05 asks Grok to "Define JSON/TS schema for feature/supabase-tracker integration", behind `WEDDINGS_ENABLED = false`. Gemini's Entry 2 asks for the JSON/TypeScript schema for this module.

## 2. Where it fits

- Uses the existing in-house wedding stack: Stripe plus the `couple` dashboard. No third-party wedding CRM.
- Couple side: a "Ceremony" tab in `/dashboard`, visible only when `WEDDINGS_ENABLED` is true and the booking has a paid deposit.
- Office side: a read/review panel on `/admin/bookings/[id]`.
- Private wedding data stays separate from community content. No ceremony data is readable by `community` role users.

## 3. TypeScript schema

```ts
export type CeremonyKind = 'wedding' | 'handfasting' | 'vow_renewal' | 'elopement'

export type CeremonyStatus = 'draft' | 'submitted' | 'in_review' | 'final'

/** One selectable option inside a section (maps to a numbered question/option in the source docs). */
export interface CeremonyOption {
  id: string            // stable, e.g. 'invocation.nature_based'
  label: string         // short name shown to the couple
  sampleText?: string   // sample wording from the source doc
  allowsCustomText?: boolean
}

export interface CeremonySection {
  id: string            // e.g. 'processional', 'invocation', 'welcome', 'story', 'presentation',
                        // 'remembrances', 'readings', 'vows', 'handfasting', 'unity', 'rings', 'closing'
  title: string
  helpText?: string
  choice: 'single' | 'multiple' | 'text'
  options: CeremonyOption[]
  appliesTo: CeremonyKind[]
  sortOrder: number
}

/** The couple's answer for one section. */
export interface CeremonyAnswer {
  sectionId: string
  optionIds: string[]   // empty for free-text sections
  customText?: string   // couple's own wording or notes for the officiant
}

export interface CeremonyDraft {
  id: string
  bookingId: string     // public.bookings.id
  kind: CeremonyKind
  status: CeremonyStatus
  answers: CeremonyAnswer[]
  partnerNames: [string, string]
  officiantNotes?: string  // Office only
  updatedAt: string
  submittedAt?: string
}

/** Versioned template so wording can change without breaking saved drafts. */
export interface CeremonyTemplate {
  version: string       // e.g. '2027.1'
  sections: CeremonySection[]
}
```

## 4. JSON example

```json
{
  "bookingId": "<booking-id>",
  "kind": "handfasting",
  "status": "draft",
  "partnerNames": ["Partner 1", "Partner 2"],
  "answers": [
    { "sectionId": "invocation", "optionIds": ["invocation.nature_based"] },
    { "sectionId": "handfasting", "optionIds": ["handfasting.repeat_after_officiant"], "customText": "We would like to face North." },
    { "sectionId": "unity", "optionIds": ["unity.oathing_stone", "unity.ring_warming"] }
  ]
}
```

## 5. Storage (proposal only, not applied)

No migration is applied during beta. When weddings are turned on, the proposed tables are:

- `ceremony_templates (version text primary key, sections jsonb, created_at)`
- `ceremony_drafts (id uuid pk, booking_id fk -> bookings, kind, status, answers jsonb, template_version, officiant_notes, updated_at, submitted_at)`

RLS sketch: a couple can read and update only the draft for their own booking, and only while status is `draft` or `submitted`. Admins have full access. Community roles have no access.

## 6. Flow

1. Couple opens the Ceremony tab and picks a ceremony kind. The matching template loads.
2. Couple answers section by section; progress saves as `draft`.
3. Couple submits (`submitted`). The Office is notified in the booking view.
4. Office reviews, adds notes, and marks `in_review`, then `final`. The final script is stored as a booking document.
5. Couple can view the final script but not edit it.

## 7. Rules

- Behind `WEDDINGS_ENABLED = false` until Grymm turns weddings back on.
- Option wording comes from the two source docs; keep inclusive partner wording ("Partner 1", "Partner 2").
- No client names or ceremony text in shared AI docs or logs.
- Option #4 palette; Almendra Display for headings only, Newsreader for body and controls.

## 8. Open questions for Grymm

- Should the couple be able to download the draft as PDF before the officiant finalizes it?
- Should vow renewals and elopements use shorter templates?
- Who gets notified when a couple submits: Office email, or only the booking view?
