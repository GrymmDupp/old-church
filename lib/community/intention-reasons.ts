import 'server-only'
import type { IntentionGroup, IntentionMatch } from './intentions'

function normalize(s: string) {
  return s.replace(/\s+/g, ' ').trim()
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function shorten(s: string, max = 120): string | null {
  const t = normalize(s)
  if (t.length <= max) return t
  return null
}

/** Use an existing descriptive passage that actually relates to this intention. */
export function reasonForIntentionMatch(
  group: IntentionGroup,
  m: IntentionMatch,
  summary: string | null | undefined,
): string | null {
  const terms = Array.from(new Set([
    ...group.synonyms,
    ...group.label.split(/&|,|\(|\)/).map(s => s.trim()),
  ].map(s => s.toLowerCase()).filter(s => s.length >= 3)))

  const evidence = normalize(m.evidence ?? '')
  const field = m.matched_field ?? ''

  // Structured intention tags are often just a single keyword.
  if (evidence.length <= 45 && !evidence.startsWith('…')) {
    terms.push(evidence.toLowerCase())
  }
  const pattern = terms.length
    ? new RegExp('\\b(?:' + terms.map(escapeRegExp).join('|') + ')', 'i')
    : null

  const candidates: string[] = []
  if (field !== 'intentions' && field !== 'name' && evidence.length > 45) candidates.push(evidence)
  if (summary) candidates.push(summary)

  for (const text of candidates) {
    const sentences = normalize(text).split(/(?<=[.!?])\s+(?=[A-Z"“'])/)
    for (const raw of sentences) {
      let sentence = raw.trim()
      if (!pattern || !pattern.test(sentence)) continue
      // Skip fragments cut from the middle of a word.
      if (sentence.startsWith('…') || sentence.startsWith('...')) continue
      if (sentence.endsWith('…') || sentence.endsWith('...')) continue
      const domain = sentence.match(/Domain:\s*(.+)/)
      if (domain) {
        const before = sentence.slice(0, domain.index).trim()
        if (before && pattern.test(before)) sentence = before
        else sentence = 'Associated with ' + domain[1].trim()
      }
      const lore = sentence.match(/^Lore uses:\s*(.+)/i)
      if (lore) sentence = 'Traditionally linked with ' + lore[1].trim()
      if (sentence.length < 12) continue
      if (sentence.split(/\s+/).length < 3) continue
      // A single quotation excerpt should not dominate the card.
      const short = shorten(sentence)
      if (short) return /[.!?"”']$/.test(short) ? short : short + '.'
    }
  }

  // Preserve a more descriptive existing association, such as "Universal Love".
  if ((field === 'intentions' || field.startsWith('details:')) && evidence) {
    const words = evidence.split(/\s+/)
    if (field === 'details: Title' && words.length >= 3 && evidence.length <= 120) {
      return /[.!?]$/.test(evidence) ? evidence : evidence + '.'
    }
    if (words.length >= 2 && evidence.length <= 70 && field === 'intentions') {
      const phrase = evidence.charAt(0).toLowerCase() + evidence.slice(1)
      return 'Associated with ' + phrase.replace(/[.]+$/, '') + '.'
    }
  }
  return null
}
