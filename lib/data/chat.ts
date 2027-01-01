import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import { mockStore, newId } from '@/lib/mock/store'
import { getViewer, canUseCodex, DEMO_COMMUNITY_USER } from './community'
import { getSession } from '@/lib/auth/session'
import { validateMessage, rateLimited, slugOk } from '@/lib/community/chat-rules'

// COMMUNITY side only. Tables chat_channels / chat_messages (migration 20261215200000): community members and the
// owner may read and write; couples and vendor_guest accounts have no policy. In demo mode a per-process store is used.

export type Channel = { id: string; name: string; description: string | null }
export type Message = { id: string; channelId: string; userId: string; authorName: string; body: string; createdAt: string; mine: boolean }

async function me(): Promise<{ id: string; demo: boolean } | null> {
  const v = await getViewer()
  if (!canUseCodex(v)) return null
  return v.kind === 'demo' ? { id: DEMO_COMMUNITY_USER, demo: true } : { id: v.userId, demo: false }
}

export async function listChannels(): Promise<Channel[]> {
  const u = await me(); if (!u) return []
  if (u.demo) return mockStore().chat.channels.slice().sort((a, b) => a.sortOrder - b.sortOrder).map(c => ({ id: c.id, name: c.name, description: c.description }))
  const { data } = await createServerSupabase()!.from('chat_channels').select('id, name, description').order('sort_order')
  return (data ?? []) as Channel[]
}

export async function getChannel(id: string): Promise<Channel | null> {
  return (await listChannels()).find(c => c.id === id) ?? null
}

export async function listMessages(channelId: string, limit = 100): Promise<Message[]> {
  const u = await me(); if (!u || !slugOk(channelId)) return []
  if (u.demo) {
    return mockStore().chat.messages.filter(m => m.channelId === channelId).slice(-limit).map(m => ({ ...m, mine: m.userId === u.id }))
  }
  const { data } = await createServerSupabase()!.from('chat_messages').select('id, channel_id, user_id, author_name, body, created_at')
    .eq('channel_id', channelId).order('created_at', { ascending: false }).limit(limit)
  return ((data ?? []) as { id: string; channel_id: string; user_id: string; author_name: string; body: string; created_at: string }[])
    .reverse().map(r => ({ id: r.id, channelId: r.channel_id, userId: r.user_id, authorName: r.author_name, body: r.body, createdAt: r.created_at, mine: r.user_id === u.id }))
}

export async function postMessage(channelId: string, raw: string): Promise<{ ok: boolean; message: string }> {
  const u = await me(); if (!u) return { ok: false, message: 'Not available for this account.' }
  if (!slugOk(channelId)) return { ok: false, message: 'Unknown channel.' }
  const v = validateMessage(raw)
  if (!v.ok) return { ok: false, message: v.error }
  if (u.demo) {
    const s = mockStore()
    if (!s.chat.channels.some(c => c.id === channelId)) return { ok: false, message: 'Unknown channel.' }
    const mine = s.chat.messages.filter(m => m.userId === u.id).map(m => Date.parse(m.createdAt))
    const limited = rateLimited(mine)
    if (limited) return { ok: false, message: limited }
    s.chat.messages.push({ id: newId('msg'), channelId, userId: u.id, authorName: 'You (demo)', body: v.body, createdAt: new Date().toISOString() })
    return { ok: true, message: 'Posted (demo mode: kept in memory only).' }
  }
  const { error } = await createServerSupabase()!.from('chat_messages').insert({ channel_id: channelId, body: v.body })
  return error ? { ok: false, message: error.message.replace(/^.*?(Slow down[^"]*|Write something[^"]*|Messages are limited[^"]*).*$/, '$1') } : { ok: true, message: 'Posted.' }
}

export async function deleteMessage(id: string): Promise<void> {
  const u = await me(); if (!u) return
  if (u.demo) { const s = mockStore(); s.chat.messages = s.chat.messages.filter(m => !(m.id === id && m.userId === u.id)); return }
  await createServerSupabase()!.from('chat_messages').delete().eq('id', id) // RLS: own messages only
}

// ---- owner moderation (admin area, not the community area)
export async function adminRecentMessages(limit = 100): Promise<(Message & { channelName: string })[]> {
  const s = await getSession()
  if (dataSource() === 'mock') {
    const st = mockStore().chat
    return st.messages.slice(-limit).reverse().map(m => ({ ...m, mine: false, channelName: st.channels.find(c => c.id === m.channelId)?.name ?? m.channelId }))
  }
  if (!s || s.role !== 'admin') return []
  const { data } = await createServerSupabase()!.from('chat_messages').select('id, channel_id, user_id, author_name, body, created_at, chat_channels(name)')
    .order('created_at', { ascending: false }).limit(limit)
  return ((data ?? []) as unknown as { id: string; channel_id: string; user_id: string; author_name: string; body: string; created_at: string; chat_channels: { name: string } | { name: string }[] | null }[])
    .map(r => ({ id: r.id, channelId: r.channel_id, userId: r.user_id, authorName: r.author_name, body: r.body, createdAt: r.created_at, mine: false,
      channelName: (Array.isArray(r.chat_channels) ? r.chat_channels[0]?.name : r.chat_channels?.name) ?? r.channel_id }))
}

export async function adminDeleteMessage(id: string): Promise<void> {
  if (dataSource() === 'mock') { const s = mockStore(); s.chat.messages = s.chat.messages.filter(m => m.id !== id); return }
  const s = await getSession(); if (!s || s.role !== 'admin') return
  await createServerSupabase()!.from('chat_messages').delete().eq('id', id) // RLS: chat_messages_moderate (admin only)
}
