import 'server-only'
import { createServerSupabase, createServiceSupabase } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth/session'
import type { Role } from '@/lib/auth/access'
import { dataSource } from './source'
import { mockStore, newId } from '@/lib/mock/store'
import { guildName, entry } from '@/lib/community/codex'
import type { VendorGig } from '@/lib/types/booking'

// Everything here is the COMMUNITY side of the app. It never reads bookings, payments or couples:
//  - gigs come from the RLS-scoped my_vendor_gigs view (logistics only, assigned bookings only)
//  - journal + guild membership are community-only tables (see migration 20261215190000)

export type Viewer =
  | { kind: 'demo' }
  | { kind: 'member'; role: Role; userId: string; name: string | null }
  | { kind: 'signed_out' }

export async function getViewer(): Promise<Viewer> {
  if (dataSource() === 'mock') return { kind: 'demo' }
  const s = await getSession()
  if (!s) return { kind: 'signed_out' }
  return { kind: 'member', role: s.role, userId: s.userId, name: s.displayName }
}

/** True when the viewer may use the Codex area (community members, the owner using the community app, or demo mode). Vendor-only accounts may not. */
export const canUseCodex = (v: Viewer): v is Exclude<Viewer, { kind: 'signed_out' }> => v.kind === 'demo' || (v.kind === 'member' && (v.role === 'community' || v.role === 'admin' || v.role === 'steward'))

export const DEMO_COMMUNITY_USER = 'mock-community-user'
export const DEMO_VENDOR_USER = 'mock-community-vendor'

/** Bookings this community member was hired for as a vendor. Scoped by the database, not by this code. */
export async function getMyGigs(): Promise<VendorGig[]> {
  const v = await getViewer()
  if (v.kind === 'signed_out') return []
  if (v.kind === 'demo') {
    const s = mockStore()
    return s.vendors.filter(x => x.userId === DEMO_VENDOR_USER).flatMap(x => {
      const b = s.bookings.find(bk => bk.id === x.bookingId)
      if (!b) return []
      const l = s.links.find(k => k.vendorId === x.id && !k.revokedAt)
      return [{ vendorId: x.id, bookingId: b.id, name: x.name, role: x.role, coupleNames: b.coupleNames, eventDate: b.eventDate, ceremonyTime: b.ceremonyTime, token: l?.token }]
    })
  }
  const sb = createServerSupabase()!
  const { data } = await sb.from('my_vendor_gigs').select('vendor_id, booking_id, name, role, couple_names, event_date, ceremony_time')
  const gigs = (data ?? []) as { vendor_id: string; booking_id: string; name: string; role: string | null; couple_names: string; event_date: string | null; ceremony_time: string | null }[]
  if (!gigs.length) return []
  // The raw share token for the gig (service role, only for rows the member's own RLS already returned).
  const svc = createServiceSupabase()
  const tokens = new Map<string, string>()
  if (svc) {
    const { data: links } = await svc.from('share_links').select('vendor_id, token, expires_at, revoked_at')
      .in('vendor_id', gigs.map(g => g.vendor_id)).eq('audience', 'vendor').is('revoked_at', null)
    for (const l of (links ?? []) as { vendor_id: string; token: string | null; expires_at: string | null }[]) {
      if (l.token && (!l.expires_at || new Date(l.expires_at) > new Date())) tokens.set(l.vendor_id, l.token)
    }
  }
  return gigs.map(g => ({
    vendorId: g.vendor_id, bookingId: g.booking_id, name: g.name, role: g.role, coupleNames: g.couple_names,
    eventDate: g.event_date ?? '', ceremonyTime: g.ceremony_time ?? '', token: tokens.get(g.vendor_id),
  }))
}

// ---------------------------------------------------------------- journal
export type JournalEntry = { id: string; title: string | null; body: string; createdAt: string }

export async function listJournal(): Promise<JournalEntry[]> {
  const v = await getViewer()
  if (!canUseCodex(v)) return []
  if (v.kind === 'demo') return mockStore().journal.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const sb = createServerSupabase()!
  const { data } = await sb.from('journal_entries').select('id, title, body, created_at').order('created_at', { ascending: false })
  return ((data ?? []) as { id: string; title: string | null; body: string; created_at: string }[])
    .map(r => ({ id: r.id, title: r.title, body: r.body, createdAt: r.created_at }))
}

export async function addJournal(title: string, body: string): Promise<{ ok: boolean; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Not available for this account.' }
  body = body.trim(); title = title.trim().slice(0, 200)
  if (!body) return { ok: false, message: 'Write something first.' }
  if (body.length > 20000) return { ok: false, message: 'That entry is too long (20,000 characters max).' }
  if (v.kind === 'demo') {
    mockStore().journal.push({ id: newId('jr'), title: title || null, body, createdAt: new Date().toISOString() })
    return { ok: true, message: 'Saved (demo mode: kept in memory only).' }
  }
  const sb = createServerSupabase()!
  const { error } = await sb.from('journal_entries').insert({ user_id: v.userId, title: title || null, body })
  return error ? { ok: false, message: 'Could not save: ' + error.message } : { ok: true, message: 'Saved to your private journal.' }
}

export async function deleteJournal(id: string): Promise<void> {
  const v = await getViewer()
  if (!canUseCodex(v)) return
  if (v.kind === 'demo') { const s = mockStore(); s.journal = s.journal.filter(j => j.id !== id); return }
  await createServerSupabase()!.from('journal_entries').delete().eq('id', id)
}

// ---------------------------------------------------------------- guild membership
// Members may belong to more than one guild (M04: primary key (user_id, guild_id)).
// Everyone joins as Seeker; higher ranks are confirmed by the Elder Guild / owner.
export type GuildRank = 'seeker' | 'apprentice' | 'journeyman' | 'master'
export type GuildMembership = { guildId: string; guildName: string; rank: GuildRank; joinedAt: string }

export const RANK_LABEL: Record<GuildRank, string> = { seeker: 'Seeker', apprentice: 'Apprentice', journeyman: 'Journeyman', master: 'Master' }

export async function getMyGuilds(): Promise<GuildMembership[]> {
  const v = await getViewer()
  if (!canUseCodex(v)) return []
  let rows: { guild_id: string; rank: GuildRank; joined_at: string }[] = []
  if (v.kind === 'demo') {
    rows = mockStore().guilds.map(m => ({ guild_id: m.guildId, rank: m.rank, joined_at: m.joinedAt }))
  } else {
    const { data } = await createServerSupabase()!.from('guild_memberships').select('guild_id, rank, joined_at').order('joined_at')
    rows = (data as typeof rows | null) ?? []
  }
  return rows.map(row => {
    if (row.guild_id === 'guilds-teen-seekers') {
      return { guildId: row.guild_id, guildName: 'Teen Seekers', rank: row.rank, joinedAt: row.joined_at }
    }
    const g = entry(row.guild_id)
    return { guildId: row.guild_id, guildName: g ? guildName(g) : row.guild_id, rank: row.rank, joinedAt: row.joined_at }
  })
}

/** First guild joined, for places that show a single guild. */
export async function getMyGuild(): Promise<GuildMembership | null> {
  return (await getMyGuilds())[0] ?? null
}

export async function joinGuild(guildId: string): Promise<{ ok: boolean; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Not available for this account.' }
  const isTeenSeekers = guildId === 'guilds-teen-seekers'
  const g = isTeenSeekers ? null : entry(guildId)
  if (!isTeenSeekers && (!g || g.collection !== 'guilds')) return { ok: false, message: 'Unknown guild.' }
  if (v.kind === 'demo') {
    const list = mockStore().guilds
    if (!list.some(m => m.guildId === guildId)) list.push({ guildId, rank: 'seeker', joinedAt: new Date().toISOString() })
    return { ok: true, message: 'Joined ' + (g ? guildName(g) : 'Teen Seekers') + ' as a Seeker (demo mode).' }
  }
  const sb = createServerSupabase()!
  // Multi-guild: joining adds this guild and keeps any others. Rank comes from the column default ('seeker').
  const { error } = await sb.from('guild_memberships').upsert(
    { user_id: v.userId, guild_id: guildId },
    { onConflict: 'user_id,guild_id', ignoreDuplicates: true },
  )
  return error ? { ok: false, message: 'Could not join: ' + error.message } : { ok: true, message: 'You joined ' + (g ? guildName(g) : 'Teen Seekers') + ' as a Seeker.' }
}

export async function leaveGuild(guildId?: string): Promise<void> {
  const v = await getViewer()
  if (!canUseCodex(v)) return
  if (v.kind === 'demo') {
    const s = mockStore()
    s.guilds = guildId ? s.guilds.filter(m => m.guildId !== guildId) : []
    return
  }
  let q = createServerSupabase()!.from('guild_memberships').delete().eq('user_id', v.userId)
  if (guildId) q = q.eq('guild_id', guildId)
  await q
}
