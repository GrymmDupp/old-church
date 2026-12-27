// Visual Oracle decks (Gussy's Oracle of Light, Grymm's Shadow Oracle) saved into the private draw log.
// The database only allows deck values tarot_rws / elder_futhark / ogham and card ids like
// "divination--<slug>", so an oracle draw is stored as deck "ogham" with spread_variant
// "oracle-light" or "shadow-oracle", and each card id is "divination--<variant>-<number>".
// Display code maps these back to the oracle deck and card title. No schema change needed.
import { GUSSY_TAROT, GRYMM_ORACLE } from './canva-assets'

export type OracleVariant = 'oracle-light' | 'shadow-oracle'

export const ORACLE_DECK_STORAGE = 'ogham'

export function isOracleVariant(v: string | null | undefined): v is OracleVariant {
  return v === 'oracle-light' || v === 'shadow-oracle'
}

export function oracleDeckName(v: OracleVariant): string {
  return v === 'oracle-light' ? 'Oracle of Light' : 'Shadow Oracle'
}

export function oracleCardId(v: OracleVariant, number: number): string {
  return 'divination--' + v + '-' + number
}

export function parseOracleCardId(id: string): { variant: OracleVariant; number: number } | null {
  const m = /^divination--(oracle-light|shadow-oracle)-(\d{1,3})$/.exec(id)
  if (!m) return null
  return { variant: m[1] as OracleVariant, number: Number(m[2]) }
}

export function oracleCard(id: string): { name: string; src: string; meaning: string | null; deckName: string } | null {
  const p = parseOracleCardId(id)
  if (!p) return null
  if (p.variant === 'oracle-light') {
    const c = GUSSY_TAROT.cards.find(x => x.number === p.number)
    return c ? { name: '#' + c.number + ' ' + c.title, src: c.src, meaning: null, deckName: oracleDeckName(p.variant) } : null
  }
  const c = GRYMM_ORACLE.cards.find(x => x.number === p.number)
  return c ? { name: '#' + c.number + ' ' + c.title, src: c.front, meaning: c.meaningText, deckName: oracleDeckName(p.variant) } : null
}
