import resourcesJson from '@/data/community/resources/resources.json'

const ids = new Set(
  ((resourcesJson as { entries: { id: string }[] }).entries ?? []).map(e => e.id),
)

export function relatedIdsFromForm(form: FormData): string[] | null {
  if (form.get('relatedPresent') !== '1') return null
  const out: string[] = []
  for (const value of form.getAll('relatedCompendiumIds')) {
    const id = String(value).trim()
    if (ids.has(id) && !out.includes(id)) out.push(id)
    if (out.length >= 24) break
  }
  return out
}
