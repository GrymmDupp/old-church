// Where each Google Drive source lives in the app, what was skipped on purpose, and open conflicts.
// Drive is read-only for this project. Shown on /admin/community-sources (owner only).
export const DRIVE_MAP: { drive: string; app: string; note?: string }[] = [
  { drive: 'Sheet "Purple Door Data Base" (20 tabs)', app: '/community/resources (all tabs except "Start Here" and "Index", which are guidance and navigation)', note: 'Raw tab exports in data/community/drive/raw; rebuilt with node scripts/build-resources.mjs.' },
  { drive: 'Sheet "Word Mantras"', app: '/community/resources/mantras', note: 'Merged with the Data Base "Word Mantra" tab by word.' },
  { drive: 'Sheet "Worts A-Z" (63 tabs)', app: '/community/resources/worts and linked from the matching Plant Majick entry', note: 'Only tabs with content are imported; empty tabs are listed below.' },
  { drive: 'Sheet "what are the guilds"', app: '/community/guilds and /community/guilds/[id]', note: 'Cross-checked with the Compendium wording; see conflicts. Rebuilt with node scripts/build-guilds.mjs.' },
  { drive: 'Docs "Herbalist Guild Charm Quest", "Astrology Guild Charm Quest"', app: 'Guild pages (outline of the three charms and their requirements)', note: 'The Astrology doc also holds a badge policy and a paid-membership pitch; neither is imported.' },
  { drive: 'Folder "Event Media Packs" (one subfolder per event, 2026-12-13 to 2026-12-27)', app: '/community/events and /community/events/[id] (rich event cards)', note: 'Matched to Compendium events by date only. Text from the 00 copy pack / 02 Description docs; rebuilt with node scripts/build-events.mjs.' },
  { drive: 'Folder "Published Issues" (eZine) and the Samhain article-ideas doc', app: '/community/library (titles and themes of 26 issues; no issue text, no links)', note: 'Issues are a paid publication. Rebuilt with node scripts/build-library.mjs.' },
  { drive: 'Data Base tab "Path journal", "Pause For Peace"; Root & Rede "Daily_Working" sheet labels', app: '/community/journal prompts and /community/learning', note: 'Only the template columns and weekly labels are used; no student data.' },
]
export const DRIVE_SKIPPED: { item: string; why: string }[] = [
  { item: 'Discord content', why: 'Discord is no longer used.' },
  { item: '"Your notes" columns in the Data Base', why: 'Blank personal space for readers; not imported.' },
  { item: '"Path Journal" tab', why: 'A template. It becomes journal prompts, not stored answers.' },
  { item: 'Data Base "Start Here" and "Index" tabs', why: 'Navigation inside the spreadsheet; the care notes were rewritten on /community/resources.' },
  { item: 'Guild submissions and drafts in folders 01 and 02 under "Guild Content"', why: 'Unapproved drafts. The "03_Final Approved" folders are empty, so nothing is published.' },
  { item: 'Sheet "Guild Links"', why: 'Rows are misaligned with the guild names; guesswork would be needed.' },
  { item: 'Event Media Pack "05 - Details" docs and the ceremony script', why: 'Internal run sheets, not public copy.' },
  { item: 'Root & Rede student names, emails and payments', why: 'Private.' },
]
export const DRIVE_IMAGE_BLOCKER = 'Drive images (Codex Art plates, Crystals, Event Media Pack art) cannot be downloaded by the app builder: the connectors expose text only, and the files are not link-shared. 60 plates are referenced by the Data Base sheet (data/community/resources/plates.json). To attach them, either share the folders "Codex Art" and "Crystals" by link (view only) or drop the files in data/community/art-src/ and run node scripts/import-plates.mjs.'
