// Resolve saved Compendium bookmarks to their real title and page, using the same
// lookup the Book of Shadows "Saved" tab uses (entry() from lib/community/codex).
import { entry } from '@/lib/community/codex'
import type { ShelfItem } from './room'

export function resolveCompendiumBookmark(b: { id: string; targetId: string }): ShelfItem {
  const e = entry(b.targetId)
  if (e && e.collection !== 'guilds') {
    return { id: b.id, kind: 'compendium', title: e.title, href: '/community/codex/' + e.collection + '/' + e.id }
  }
  if (e && e.collection === 'guilds') {
    return { id: b.id, kind: 'compendium', title: e.title, href: '/community/guilds/' + e.id }
  }
  // Unknown id: same fallback as the Book of Shadows Saved tab (search by the id).
  return {
    id: b.id,
    kind: 'compendium',
    title: b.targetId.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
    href: '/community/search?q=' + encodeURIComponent(b.targetId),
  }
}
