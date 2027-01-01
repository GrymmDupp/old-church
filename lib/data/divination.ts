import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import {
  getCardById,
  findSpread,
  type DivinationDeck,
  type DivinationSpread,
  type DivinationSuit,
  type DivinationElement,
  type SavedDraw,
} from '@/lib/community/divination'
import { ORACLE_DECK_STORAGE, isOracleVariant, oracleCard, oracleDeckName, type OracleVariant } from '@/lib/community/oracle-history'

export interface DivinationPrefs {
  defaultDeck: DivinationDeck
  reversalsTarot: boolean
  reversalsRunes: boolean
  dailyDeck: DivinationDeck
}

export const DEFAULT_DIVINATION_PREFS: DivinationPrefs = {
  defaultDeck: 'tarot_rws',
  reversalsTarot: true,
  reversalsRunes: false,
  dailyDeck: 'tarot_rws',
}

// Local date in America/Detroit (YYYY-MM-DD)
export function localDateIso(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Detroit',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const y = parts.find(p => p.type === 'year')?.value ?? '2026'
  const m = parts.find(p => p.type === 'month')?.value ?? '12'
  const d = parts.find(p => p.type === 'day')?.value ?? '19'
  return `${y}-${m}-${d}`
}

// In-memory demo store (per server process; never touches live DB)
const demoPrefs: DivinationPrefs = { ...DEFAULT_DIVINATION_PREFS }
const demoDraws: SavedDraw[] = []

export async function getDivinationPrefs(): Promise<DivinationPrefs> {
  if (dataSource() === 'mock') return { ...demoPrefs }
  const sb = createServerSupabase()
  if (!sb) throw new Error('This feature isn’t available right now. Please try again in a little while.')
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { ...DEFAULT_DIVINATION_PREFS }
  const { data } = await sb
    .from('divination_prefs')
    .select('default_deck, reversals_tarot, reversals_runes, daily_deck')
    .eq('user_id', user.id)
    .maybeSingle()
  if (!data) return { ...DEFAULT_DIVINATION_PREFS }
  return {
    defaultDeck: data.default_deck === 'elder_futhark' ? 'elder_futhark' : 'tarot_rws',
    reversalsTarot: Boolean(data.reversals_tarot),
    reversalsRunes: Boolean(data.reversals_runes),
    dailyDeck: data.daily_deck === 'elder_futhark' ? 'elder_futhark' : 'tarot_rws',
  }
}

export async function saveDivinationPrefs(patch: Partial<DivinationPrefs>): Promise<{ ok: boolean; prefs: DivinationPrefs; message?: string }> {
  const current = await getDivinationPrefs()
  const next: DivinationPrefs = {
    defaultDeck: patch.defaultDeck === 'elder_futhark' ? 'elder_futhark' : patch.defaultDeck === 'tarot_rws' ? 'tarot_rws' : current.defaultDeck,
    reversalsTarot: typeof patch.reversalsTarot === 'boolean' ? patch.reversalsTarot : current.reversalsTarot,
    reversalsRunes: typeof patch.reversalsRunes === 'boolean' ? patch.reversalsRunes : current.reversalsRunes,
    dailyDeck: patch.dailyDeck === 'elder_futhark' ? 'elder_futhark' : patch.dailyDeck === 'tarot_rws' ? 'tarot_rws' : current.dailyDeck,
  }
  if (dataSource() === 'mock') {
    Object.assign(demoPrefs, next)
    return { ok: true, prefs: { ...demoPrefs } }
  }
  const sb = createServerSupabase()
  if (!sb) throw new Error('This feature isn’t available right now. Please try again in a little while.')
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { ok: false, prefs: current, message: 'Sign in to save preferences.' }
  const { error } = await sb.from('divination_prefs').upsert({
    user_id: user.id,
    default_deck: next.defaultDeck,
    reversals_tarot: next.reversalsTarot,
    reversals_runes: next.reversalsRunes,
    daily_deck: next.dailyDeck,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' })
  if (error) return { ok: false, prefs: current, message: error.message }
  return { ok: true, prefs: next }
}

export async function listDivinationDraws(limit = 60): Promise<SavedDraw[]> {
  if (dataSource() === 'mock') return demoDraws.slice(0, limit)
  const sb = createServerSupabase()
  if (!sb) throw new Error('This feature isn’t available right now. Please try again in a little while.')
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return []
  const { data: rows } = await sb
    .from('divination_draws')
    .select('id, deck, spread, spread_variant, reversals_enabled, is_daily, drawn_on, question, first_impression, evening_reflection, journal_entry_id, created_at')
    .eq('user_id', user.id)
    .order('drawn_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit)
  if (!rows?.length) return []
  const ids = rows.map(r => r.id)
  const { data: cardRows } = await sb
    .from('divination_draw_cards')
    .select('draw_id, position_index, position_label, codex_entry_id, reversed, suit, element')
    .in('draw_id', ids)
    .order('position_index', { ascending: true })
  const byDraw = new Map<string, SavedDraw['cards']>()
  for (const c of cardRows ?? []) {
    const list = byDraw.get(c.draw_id) ?? []
    list.push({
      positionIndex: c.position_index,
      positionLabel: c.position_label,
      codexEntryId: c.codex_entry_id,
      reversed: Boolean(c.reversed),
      suit: (c.suit as DivinationSuit) ?? null,
      element: (c.element as DivinationElement) ?? null,
    })
    byDraw.set(c.draw_id, list)
  }
  return rows.map(r => ({
    id: r.id,
    deck: r.deck === 'elder_futhark' ? 'elder_futhark' : 'tarot_rws',
    spread: r.spread as DivinationSpread,
    spreadVariant: r.spread_variant ?? null,
    reversalsEnabled: Boolean(r.reversals_enabled),
    isDaily: Boolean(r.is_daily),
    drawnOn: r.drawn_on,
    question: r.question ?? null,
    firstImpression: r.first_impression ?? null,
    eveningReflection: r.evening_reflection ?? null,
    journalEntryId: r.journal_entry_id ?? null,
    createdAt: r.created_at,
    cards: byDraw.get(r.id) ?? [],
  }))
}

export interface SaveDrawInput {
  deck: DivinationDeck
  spread: DivinationSpread
  spreadVariant?: string | null
  reversalsEnabled: boolean
  question?: string
  firstImpression?: string
  cards: {
    positionIndex: number
    positionLabel: string
    codexEntryId: string
    reversed: boolean
  }[]
}

export async function saveDivinationDraw(input: SaveDrawInput): Promise<{ ok: boolean; draw?: SavedDraw; message?: string }> {
  if (!input.cards.length || input.cards.length > 13) {
    return { ok: false, message: 'Draw must have between 1 and 13 cards.' }
  }
  // Validate every card against the deployed Codex snapshot
  const validatedCards = []
  const seen = new Set<string>()
  for (const c of input.cards) {
    const card = getCardById(c.codexEntryId)
    if (!card) return { ok: false, message: 'Unknown card id: ' + c.codexEntryId }
    if (seen.has(card.id)) return { ok: false, message: 'Duplicate card in spread.' }
    seen.add(card.id)
    validatedCards.push({
      positionIndex: c.positionIndex,
      positionLabel: c.positionLabel.slice(0, 60),
      codexEntryId: card.id,
      reversed: Boolean(c.reversed) && card.canReverse && input.reversalsEnabled,
      suit: card.suit,
      element: card.element,
    })
  }

  const drawnOn = localDateIso()
  const question = input.question?.trim().slice(0, 500) || null
  const firstImpression = input.firstImpression?.trim().slice(0, 5000) || null

  if (dataSource() === 'mock') {
    const hasDaily = input.spread === 'daily_one' && demoDraws.some(d => d.isDaily && d.deck === input.deck && d.drawnOn === drawnOn)
    const draw: SavedDraw = {
      id: crypto.randomUUID(),
      deck: input.deck,
      spread: input.spread,
      spreadVariant: input.spreadVariant ?? null,
      reversalsEnabled: input.reversalsEnabled,
      isDaily: input.spread === 'daily_one' && !hasDaily,
      drawnOn,
      question,
      firstImpression,
      eveningReflection: null,
      journalEntryId: null,
      createdAt: new Date().toISOString(),
      cards: validatedCards,
    }
    demoDraws.unshift(draw)
    return { ok: true, draw }
  }

  const sb = createServerSupabase()
  if (!sb) throw new Error('This feature isn’t available right now. Please try again in a little while.')
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { ok: false, message: 'Sign in to save draws.' }

  let isDaily = false
  if (input.spread === 'daily_one') {
    const { data: existingDaily } = await sb
      .from('divination_draws')
      .select('id')
      .eq('user_id', user.id)
      .eq('deck', input.deck)
      .eq('drawn_on', drawnOn)
      .eq('is_daily', true)
      .maybeSingle()
    isDaily = !existingDaily
  }

  const { data: inserted, error: drawErr } = await sb
    .from('divination_draws')
    .insert({
      user_id: user.id,
      deck: input.deck,
      spread: input.spread,
      spread_variant: input.spreadVariant ?? null,
      reversals_enabled: input.reversalsEnabled,
      is_daily: isDaily,
      drawn_on: drawnOn,
      question,
      first_impression: firstImpression,
    })
    .select('id, deck, spread, spread_variant, reversals_enabled, is_daily, drawn_on, question, first_impression, evening_reflection, journal_entry_id, created_at')
    .single()

  if (drawErr || !inserted) {
    return { ok: false, message: drawErr?.message ?? 'Could not save draw.' }
  }

  const { error: cardsErr } = await sb.from('divination_draw_cards').insert(
    validatedCards.map(c => ({
      draw_id: inserted.id,
      position_index: c.positionIndex,
      position_label: c.positionLabel,
      codex_entry_id: c.codexEntryId,
      reversed: c.reversed,
      suit: c.suit,
      element: c.element,
    })),
  )

  if (cardsErr) {
    await sb.from('divination_draws').delete().eq('id', inserted.id)
    return { ok: false, message: cardsErr.message }
  }

  return {
    ok: true,
    draw: {
      id: inserted.id,
      deck: inserted.deck === 'elder_futhark' ? 'elder_futhark' : 'tarot_rws',
      spread: inserted.spread as DivinationSpread,
      spreadVariant: inserted.spread_variant ?? null,
      reversalsEnabled: Boolean(inserted.reversals_enabled),
      isDaily: Boolean(inserted.is_daily),
      drawnOn: inserted.drawn_on,
      question: inserted.question ?? null,
      firstImpression: inserted.first_impression ?? null,
      eveningReflection: inserted.evening_reflection ?? null,
      journalEntryId: inserted.journal_entry_id ?? null,
      createdAt: inserted.created_at,
      cards: validatedCards,
    },
  }
}

export async function updateDrawReflection(
  drawId: string,
  patch: { firstImpression?: string | null; eveningReflection?: string | null },
): Promise<{ ok: boolean; message?: string }> {
  const first = patch.firstImpression !== undefined ? (patch.firstImpression?.trim().slice(0, 5000) || null) : undefined
  const evening = patch.eveningReflection !== undefined ? (patch.eveningReflection?.trim().slice(0, 5000) || null) : undefined

  if (dataSource() === 'mock') {
    const d = demoDraws.find(x => x.id === drawId)
    if (!d) return { ok: false, message: 'We couldn’t find that draw. Please go back and try again.' }
    if (first !== undefined) d.firstImpression = first
    if (evening !== undefined) d.eveningReflection = evening
    return { ok: true }
  }

  const sb = createServerSupabase()
  if (!sb) throw new Error('This feature isn’t available right now. Please try again in a little while.')
  const update: Record<string, string | null> = {}
  if (first !== undefined) update.first_impression = first
  if (evening !== undefined) update.evening_reflection = evening
  const { error } = await sb.from('divination_draws').update(update).eq('id', drawId)
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function saveDrawToBookOfShadows(drawId: string): Promise<{ ok: boolean; journalEntryId?: string; message?: string }> {
  const draws = await listDivinationDraws(100)
  const draw = draws.find(d => d.id === drawId)
  if (!draw) return { ok: false, message: 'We couldn’t find that draw. Please go back and try again.' }
  if (draw.journalEntryId) return { ok: true, journalEntryId: draw.journalEntryId }

  const spreadDef = findSpread(draw.spread, draw.spreadVariant)
  const oracleVariant = isOracleVariant(draw.spreadVariant) ? draw.spreadVariant : null
  const cardLines = draw.cards.map(c => {
    const oracle = oracleCard(c.codexEntryId)
    if (oracle) return `**${c.positionLabel} — ${oracle.name}**${oracle.meaning ? '\n' + oracle.meaning : ''}`
    const card = getCardById(c.codexEntryId)
    const orientation = c.reversed ? ' (reversed)' : ''
    const meaning = card ? (c.reversed ? card.reversed : card.upright) : ''
    return `**${c.positionLabel} — ${card?.name ?? c.codexEntryId}${orientation}**\n${meaning}`
  })
  const firstCard = draw.cards[0] ? getCardById(draw.cards[0].codexEntryId) : null
  const title = draw.cards.length === 1 && firstCard
    ? `${draw.isDaily ? 'Daily pull' : spreadDef.shortLabel} — ${firstCard.name}${draw.cards[0].reversed ? ' (reversed)' : ''} — ${draw.drawnOn}`
    : oracleVariant
      ? `${oracleDeckName(oracleVariant)} ${draw.cards.length === 1 ? 'card' : draw.cards.length + '-card spread'} — ${draw.drawnOn}`
      : `${spreadDef.label} — ${draw.drawnOn}`

  const bodyParts = [
    draw.question ? `Question: ${draw.question}` : null,
    cardLines.join('\n\n'),
    draw.firstImpression ? `First impression:\n${draw.firstImpression}` : null,
    draw.eveningReflection ? `Evening reflection:\n${draw.eveningReflection}` : null,
  ].filter(Boolean)

  if (dataSource() === 'mock') {
    const fakeId = crypto.randomUUID()
    const d = demoDraws.find(x => x.id === drawId)
    if (d) d.journalEntryId = fakeId
    return { ok: true, journalEntryId: fakeId }
  }

  const sb = createServerSupabase()
  if (!sb) throw new Error('This feature isn’t available right now. Please try again in a little while.')
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { ok: false, message: 'Sign in to save to your Book of Shadows.' }

  const { data: jRow, error: jErr } = await sb
    .from('journal_entries')
    .insert({
      user_id: user.id,
      entry_type: 'tarot',
      title: title.slice(0, 200),
      body: bodyParts.join('\n\n').slice(0, 20000),
      tags: ['divination', oracleVariant ? 'oracle' : draw.deck === 'elder_futhark' ? 'runes' : 'tarot'],
    })
    .select('id')
    .single()

  if (jErr || !jRow) return { ok: false, message: jErr?.message ?? 'Could not create Book of Shadows entry.' }

  // Link each drawn Codex card to the Book of Shadows entry
  if (draw.cards.length) {
    await sb.from('journal_entry_links').insert(
      draw.cards.map(c => ({
        journal_entry_id: jRow.id,
        codex_entry_id: c.codexEntryId,
      })),
    )
  }

  await sb.from('divination_draws').update({ journal_entry_id: jRow.id }).eq('id', drawId)
  return { ok: true, journalEntryId: jRow.id }
}

export async function deleteDivinationDraw(drawId: string): Promise<{ ok: boolean; message?: string }> {
  if (dataSource() === 'mock') {
    const idx = demoDraws.findIndex(d => d.id === drawId)
    if (idx >= 0) demoDraws.splice(idx, 1)
    return { ok: true }
  }
  const sb = createServerSupabase()
  if (!sb) throw new Error('This feature isn’t available right now. Please try again in a little while.')
  const { error } = await sb.from('divination_draws').delete().eq('id', drawId)
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function clearDivinationHistory(): Promise<{ ok: boolean; message?: string }> {
  if (dataSource() === 'mock') {
    demoDraws.length = 0
    return { ok: true }
  }
  const sb = createServerSupabase()
  if (!sb) throw new Error('This feature isn’t available right now. Please try again in a little while.')
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { ok: false, message: 'Sign in required.' }
  const { error } = await sb.from('divination_draws').delete().eq('user_id', user.id)
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

/** Save a visual Oracle deck draw (1 or 3 cards) to the member's private draw log. */
export async function saveOracleDraw(input: {
  variant: OracleVariant
  cards: { positionIndex: number; positionLabel: string; number: number }[]
}): Promise<{ ok: boolean; draw?: SavedDraw; message?: string }> {
  if (!isOracleVariant(input.variant)) return { ok: false, message: 'Unknown oracle deck.' }
  if (!input.cards.length || input.cards.length > 3) return { ok: false, message: 'Draw 1 or 3 cards first.' }
  const cards: SavedDraw['cards'] = []
  const seen = new Set<number>()
  for (const c of input.cards) {
    const id = 'divination--' + input.variant + '-' + Number(c.number)
    if (!oracleCard(id)) return { ok: false, message: 'Unknown oracle card.' }
    if (seen.has(Number(c.number))) return { ok: false, message: 'Duplicate card in spread.' }
    seen.add(Number(c.number))
    cards.push({
      positionIndex: Math.max(0, Math.min(12, Number(c.positionIndex) || 0)),
      positionLabel: (c.positionLabel || 'Card').slice(0, 60),
      codexEntryId: id,
      reversed: false,
      suit: null,
      element: null,
    })
  }
  const spread: DivinationSpread = cards.length === 1 ? 'daily_one' : 'three_card'
  const drawnOn = localDateIso()

  if (dataSource() === 'mock') {
    const draw = {
      id: crypto.randomUUID(),
      deck: 'tarot_rws',
      spread,
      spreadVariant: input.variant,
      reversalsEnabled: false,
      isDaily: false,
      drawnOn,
      question: null,
      firstImpression: null,
      eveningReflection: null,
      journalEntryId: null,
      createdAt: new Date().toISOString(),
      cards,
    } as SavedDraw
    demoDraws.unshift(draw)
    return { ok: true, draw }
  }

  const sb = createServerSupabase()
  if (!sb) throw new Error('This feature isn’t available right now. Please try again in a little while.')
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { ok: false, message: 'Sign in to save draws.' }

  const { data: inserted, error: drawErr } = await sb
    .from('divination_draws')
    .insert({
      user_id: user.id,
      deck: ORACLE_DECK_STORAGE,
      spread,
      spread_variant: input.variant,
      reversals_enabled: false,
      is_daily: false,
      drawn_on: drawnOn,
    })
    .select('id, deck, spread, spread_variant, reversals_enabled, is_daily, drawn_on, question, first_impression, evening_reflection, journal_entry_id, created_at')
    .single()
  if (drawErr || !inserted) return { ok: false, message: drawErr?.message ?? 'Could not save draw.' }

  const { error: cardsErr } = await sb.from('divination_draw_cards').insert(
    cards.map(c => ({
      draw_id: inserted.id,
      position_index: c.positionIndex,
      position_label: c.positionLabel,
      codex_entry_id: c.codexEntryId,
      reversed: false,
      suit: null,
      element: null,
    })),
  )
  if (cardsErr) {
    await sb.from('divination_draws').delete().eq('id', inserted.id)
    return { ok: false, message: cardsErr.message }
  }
  return {
    ok: true,
    draw: {
      id: inserted.id,
      deck: 'tarot_rws',
      spread: inserted.spread as DivinationSpread,
      spreadVariant: inserted.spread_variant ?? null,
      reversalsEnabled: false,
      isDaily: false,
      drawnOn: inserted.drawn_on,
      question: null,
      firstImpression: null,
      eveningReflection: null,
      journalEntryId: inserted.journal_entry_id ?? null,
      createdAt: inserted.created_at,
      cards,
    },
  }
}
