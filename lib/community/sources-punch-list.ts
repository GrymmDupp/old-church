// /admin/community-sources is a live rolling punch list (Grymm, 2026-12-26):
// items drop off the open list once they are fixed or resolved, and new open items are added here as they come up.
// Resolved items are not kept on the page.

export type PunchListItem = {
  id: string
  topic: string
  detail: string
  added: string // YYYY-MM-DD
}

/** Open items only. Remove an item from this list when it is fixed or resolved. */
export const OPEN_SOURCE_ITEMS: PunchListItem[] = []

/** Standing decisions already applied in the app, kept for reference (not open items). */
export const PLATE_SOURCE_NOTE =
  'The cleaned Canva library (public/canva/compendium) is the primary source for Compendium plates. The old Google Drive image blocker is retired.'
