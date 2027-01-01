import { entry as codexEntry } from '@/lib/community/codex'
import { RESOURCES, resource, type Resource } from '@/lib/community/resources'

/** Compendium URL for a Resources entry. Twins go to the matching Compendium entry. */
export function compendiumHrefForResource(r: Resource): string {
  if (r.codexId) {
    const twin = codexEntry(r.codexId)
    if (twin && twin.collection !== 'guilds') return '/community/codex/' + twin.collection + '/' + twin.id
  }
  const same = codexEntry(r.id)
  if (same && same.collection !== 'guilds') return '/community/codex/' + same.collection + '/' + same.id
  return '/community/codex/' + r.category + '/' + r.id
}

export function compendiumShelfHref(category: string, codex: string | null): string {
  return '/community/codex/' + (codex || category)
}

const byCodexId = new Map<string, Resource>()
for (const r of RESOURCES) {
  if (r.codexId && !byCodexId.has(r.codexId)) byCodexId.set(r.codexId, r)
}

export function resourceForCodexEntry(id: string): Resource | undefined {
  return byCodexId.get(id) ?? resource(id)
}

export function isResourceOnlyShelf(category: string): boolean {
  return RESOURCES.some(r => r.category === category) && !['plants','baneful','trees','minerals','colors','tools','terms','emotions','mantras','intentions','deities','wheel','full-moons','new-moons','zodiac','peace','guide','guilds'].includes(category)
}
