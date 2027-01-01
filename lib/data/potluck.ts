import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import { getViewer, canUseCodex, DEMO_COMMUNITY_USER } from './community'
import { cevent } from '@/lib/community/events'
import { getSkySnapshot } from '@/lib/community/sky'
import { isPotluckGathering } from '@/lib/community/gatherings'

// "What I'm Bringing to the Table": potluck dish sign-ups for community gatherings.
// Table: public.community_event_potluck_dishes (migration 20261227160000_potluck_dish_signups.sql).
// Strictly community-side; never reads wedding tables.

export type DishCategory = 'main' | 'side' | 'dessert' | 'drink' | 'other'
export const DISH_CATEGORIES: { value: DishCategory; label: string }[] = [
  { value: 'main', label: 'Main' },
  { value: 'side', label: 'Side' },
  { value: 'dessert', label: 'Dessert' },
  { value: 'drink', label: 'Drink' },
  { value: 'other', label: 'Other' },
]
export const dishCategoryLabel = (c: string) => DISH_CATEGORIES.find(x => x.value === c)?.label ?? 'Other'

export interface PotluckDish {
  id: string
  eventId: string
  displayName: string
  dishName: string
  category: DishCategory
  dietaryNote: string | null
  isMine: boolean
  createdAt: string
}

export type PotluckResult = { ok: true } | { ok: false; message: string }

type Row = {
  id: string; event_id: string; user_id: string; display_name: string; dish_name: string
  category: DishCategory; dietary_note: string | null; created_at: string
}

const g = globalThis as unknown as { __pdPotluckDemo?: (Omit<Row, never>)[] }
function demoDishes(): Row[] {
  if (!g.__pdPotluckDemo) g.__pdPotluckDemo = []
  return g.__pdPotluckDemo
}

const MISSING_TABLE = /community_event_potluck_dishes|schema cache|does not exist/i

function toDish(r: Row, uid: string | null): PotluckDish {
  return {
    id: r.id, eventId: r.event_id, displayName: r.display_name || 'Community member', dishName: r.dish_name,
    category: r.category, dietaryNote: r.dietary_note, isMine: !!uid && r.user_id === uid, createdAt: r.created_at,
  }
}

async function viewerId(): Promise<string | null> {
  const v = await getViewer()
  if (v.kind === 'demo') return DEMO_COMMUNITY_USER
  if (v.kind === 'member') return v.userId
  return null
}

/** Dishes signed up for one gathering, oldest first. */
export async function listPotluckDishes(eventId: string): Promise<{ dishes: PotluckDish[]; unavailable: boolean }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { dishes: [], unavailable: false }
  const uid = await viewerId()
  if (dataSource() === 'mock') {
    return { dishes: demoDishes().filter(d => d.event_id === eventId).map(d => toDish(d, uid)), unavailable: false }
  }
  const sb = await createServerSupabase()
  if (!sb) return { dishes: [], unavailable: true }
  const { data, error } = await sb.from('community_event_potluck_dishes')
    .select('id, event_id, user_id, display_name, dish_name, category, dietary_note, created_at')
    .eq('event_id', eventId).order('created_at', { ascending: true })
  if (error) return { dishes: [], unavailable: MISSING_TABLE.test(error.message) }
  return { dishes: ((data ?? []) as Row[]).map(r => toDish(r, uid)), unavailable: false }
}

function cleanInput(input: { dishName: string; category: string; dietaryNote?: string }): { dishName: string; category: DishCategory; dietaryNote: string | null } | null {
  const dishName = (input.dishName ?? '').trim().slice(0, 120)
  if (!dishName) return null
  const category = (DISH_CATEGORIES.some(c => c.value === input.category) ? input.category : 'other') as DishCategory
  const dietaryNote = (input.dietaryNote ?? '').trim().slice(0, 200) || null
  return { dishName, category, dietaryNote }
}

function openForSignup(eventId: string): PotluckResult {
  const ev = cevent(eventId)
  if (!ev) return { ok: false, message: 'We couldn’t find that community gathering. Please go back and try again.' }
  if (!isPotluckGathering(ev)) return { ok: false, message: 'This gathering does not have a potluck dish sign-up.' }
  if (ev.date < getSkySnapshot().localDate) return { ok: false, message: 'This gathering has passed, so the dish list is closed.' }
  return { ok: true }
}

export async function addPotluckDish(input: { eventId: string; dishName: string; category: string; dietaryNote?: string }): Promise<PotluckResult> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member to add a dish.' }
  const open = openForSignup(input.eventId)
  if (!open.ok) return open
  const c = cleanInput(input)
  if (!c) return { ok: false, message: 'Please name the dish you are bringing.' }
  if (dataSource() === 'mock') {
    demoDishes().push({
      id: 'demo-dish-' + Math.random().toString(36).slice(2, 10), event_id: input.eventId, user_id: DEMO_COMMUNITY_USER,
      display_name: 'You', dish_name: c.dishName, category: c.category, dietary_note: c.dietaryNote, created_at: new Date().toISOString(),
    })
    return { ok: true }
  }
  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('community_event_potluck_dishes').insert({
    event_id: input.eventId, dish_name: c.dishName, category: c.category, dietary_note: c.dietaryNote,
  })
  if (error) return { ok: false, message: MISSING_TABLE.test(error.message) ? 'The potluck dish sign-up is not open yet. Please check back soon.' : error.message }
  return { ok: true }
}

export async function updatePotluckDish(input: { id: string; dishName: string; category: string; dietaryNote?: string }): Promise<PotluckResult> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member to edit a dish.' }
  const c = cleanInput(input)
  if (!c) return { ok: false, message: 'Please name the dish you are bringing.' }
  if (dataSource() === 'mock') {
    const d = demoDishes().find(x => x.id === input.id && x.user_id === DEMO_COMMUNITY_USER)
    if (!d) return { ok: false, message: 'You can only edit your own dish.' }
    d.dish_name = c.dishName; d.category = c.category; d.dietary_note = c.dietaryNote
    return { ok: true }
  }
  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  // RLS limits the update to the member's own rows (or any row for admins).
  const { data, error } = await sb.from('community_event_potluck_dishes')
    .update({ dish_name: c.dishName, category: c.category, dietary_note: c.dietaryNote }).eq('id', input.id).select('id')
  if (error) return { ok: false, message: error.message }
  if (!data?.length) return { ok: false, message: 'You can only edit your own dish.' }
  return { ok: true }
}

export async function removePotluckDish(id: string): Promise<PotluckResult> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member to remove a dish.' }
  if (dataSource() === 'mock') {
    const before = demoDishes().length
    g.__pdPotluckDemo = demoDishes().filter(x => !(x.id === id && x.user_id === DEMO_COMMUNITY_USER))
    return g.__pdPotluckDemo.length < before ? { ok: true } : { ok: false, message: 'You can only remove your own dish.' }
  }
  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { data, error } = await sb.from('community_event_potluck_dishes').delete().eq('id', id).select('id')
  if (error) return { ok: false, message: error.message }
  if (!data?.length) return { ok: false, message: 'You can only remove your own dish.' }
  return { ok: true }
}

/** Office view: every dish sign-up, grouped by gathering. Admin only (RLS also limits reads). */
export async function adminListPotluckDishes(): Promise<{ dishes: PotluckDish[]; unavailable: boolean }> {
  const v = await getViewer()
  if (!(v.kind === 'demo' || (v.kind === 'member' && (v.role === 'admin' || v.role === 'steward')))) return { dishes: [], unavailable: false }
  if (dataSource() === 'mock') return { dishes: demoDishes().map(d => toDish(d, null)), unavailable: false }
  const sb = await createServerSupabase()
  if (!sb) return { dishes: [], unavailable: true }
  const { data, error } = await sb.from('community_event_potluck_dishes')
    .select('id, event_id, user_id, display_name, dish_name, category, dietary_note, created_at')
    .order('created_at', { ascending: true })
  if (error) return { dishes: [], unavailable: true }
  return { dishes: ((data ?? []) as Row[]).map(r => toDish(r, null)), unavailable: false }
}
