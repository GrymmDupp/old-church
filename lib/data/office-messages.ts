import 'server-only'
import { createServerSupabase, createServiceSupabase } from '@/lib/supabase/server'
import { checkOfficeAccess } from './admin'
import { dataSource } from './source'

export interface OfficeThreadSummary {
  id: string
  adminUserId: string
  stewardUserId: string
  otherName: string
  otherRole: 'admin' | 'steward'
  unreadCount: number
  lastMessagePreview: string | null
  lastMessageAt: string | null
  updatedAt: string
}

export interface OfficeMessageItem {
  id: string
  threadId: string
  senderUserId: string
  senderName: string
  isMine: boolean
  body: string
  attachmentName: string | null
  attachmentMime: string | null
  attachmentUrl: string | null
  readAt: string | null
  createdAt: string
}

const PRIMARY_ADMIN_EMAIL = 'gussyandgrymm@gmail.com'

async function lookupDisplayNames(userIds: string[]): Promise<Map<string, { name: string; role: string }>> {
  const map = new Map<string, { name: string; role: string }>()
  if (!userIds.length) return map
  const svc = createServiceSupabase()
  if (!svc) return map
  const { data } = await svc
    .from('profiles')
    .select('user_id, display_name, role')
    .in('user_id', userIds)
  for (const row of (data ?? []) as { user_id: string; display_name: string | null; role: string }[]) {
    const fallback = row.role === 'admin' ? "Grymm & Gussy's Office" : 'Steward Office'
    map.set(row.user_id, { name: row.display_name?.trim() || fallback, role: row.role })
  }
  return map
}

async function ensureDefaultThreadForCaller(role: 'admin' | 'steward', userId: string): Promise<void> {
  const sb = createServerSupabase()
  const svc = createServiceSupabase()
  if (!sb || !svc) return

  if (role === 'steward') {
    const { data: existing } = await sb.from('office_threads').select('id').eq('steward_user_id', userId).limit(1)
    if (existing && existing.length > 0) return
    const { data: adminRows } = await svc.from('admins').select('user_id').limit(5)
    let adminId: string | null = null
    if (adminRows && adminRows.length > 0) {
      // Prefer gussyandgrymm@gmail.com if present
      const { data: usersPage } = await svc.auth.admin.listUsers({ perPage: 100 })
      const preferred = usersPage?.users.find(u => (u.email ?? '').toLowerCase() === PRIMARY_ADMIN_EMAIL)
      adminId = preferred?.id ?? (adminRows[0] as { user_id: string }).user_id
    }
    if (adminId && adminId !== userId) {
      await sb.from('office_threads').insert({ admin_user_id: adminId, steward_user_id: userId })
    }
  } else if (role === 'admin') {
    // Ensure a thread exists for every current steward so admin immediately sees them in Office Messages.
    const { data: stewards } = await svc.from('profiles').select('user_id').eq('role', 'steward')
    if (!stewards || stewards.length === 0) return
    const { data: existing } = await sb.from('office_threads').select('steward_user_id').eq('admin_user_id', userId)
    const have = new Set(((existing ?? []) as { steward_user_id: string }[]).map(r => r.steward_user_id))
    for (const s of stewards as { user_id: string }[]) {
      if (s.user_id !== userId && !have.has(s.user_id)) {
        await sb.from('office_threads').insert({ admin_user_id: userId, steward_user_id: s.user_id })
      }
    }
  }
}

export async function getUnreadOfficeMessageCount(): Promise<number> {
  const office = await checkOfficeAccess()
  if (!office.ok || dataSource() === 'mock') return 0
  const sb = createServerSupabase()!
  const { count } = await sb
    .from('office_messages')
    .select('id', { count: 'exact', head: true })
    .neq('sender_user_id', office.userId)
    .is('read_at', null)
  return count ?? 0
}

export async function listOfficeThreads(): Promise<OfficeThreadSummary[]> {
  const office = await checkOfficeAccess()
  if (!office.ok || dataSource() === 'mock') return []
  await ensureDefaultThreadForCaller(office.role, office.userId)
  const sb = createServerSupabase()!
  const { data: threads } = await sb
    .from('office_threads')
    .select('id, admin_user_id, steward_user_id, updated_at')
    .order('updated_at', { ascending: false })
  const rows = (threads ?? []) as { id: string; admin_user_id: string; steward_user_id: string; updated_at: string }[]
  if (!rows.length) return []

  const otherIds = Array.from(new Set(rows.map(r => (r.admin_user_id === office.userId ? r.steward_user_id : r.admin_user_id))))
  const names = await lookupDisplayNames(otherIds)

  const threadIds = rows.map(r => r.id)
  const { data: msgs } = await sb
    .from('office_messages')
    .select('id, thread_id, sender_user_id, body, attachment_name, read_at, created_at')
    .in('thread_id', threadIds)
    .order('created_at', { ascending: false })
    .limit(500)

  const unreadByThread = new Map<string, number>()
  const latestByThread = new Map<string, { preview: string; createdAt: string }>()
  for (const m of (msgs ?? []) as { thread_id: string; sender_user_id: string; body: string; attachment_name: string | null; read_at: string | null; created_at: string }[]) {
    if (!latestByThread.has(m.thread_id)) {
      const preview = m.body.trim() || (m.attachment_name ? 'Attachment: ' + m.attachment_name : '')
      latestByThread.set(m.thread_id, { preview: preview.slice(0, 120), createdAt: m.created_at })
    }
    if (m.sender_user_id !== office.userId && !m.read_at) {
      unreadByThread.set(m.thread_id, (unreadByThread.get(m.thread_id) ?? 0) + 1)
    }
  }

  return rows.map(r => {
    const isCallerAdmin = r.admin_user_id === office.userId
    const otherId = isCallerAdmin ? r.steward_user_id : r.admin_user_id
    const otherInfo = names.get(otherId)
    const latest = latestByThread.get(r.id)
    return {
      id: r.id,
      adminUserId: r.admin_user_id,
      stewardUserId: r.steward_user_id,
      otherName: otherInfo?.name ?? (isCallerAdmin ? 'Steward Office' : "Grymm & Gussy's Office"),
      otherRole: isCallerAdmin ? 'steward' : 'admin',
      unreadCount: unreadByThread.get(r.id) ?? 0,
      lastMessagePreview: latest?.preview ?? null,
      lastMessageAt: latest?.createdAt ?? null,
      updatedAt: r.updated_at,
    }
  })
}

export async function getOfficeThreadMessages(threadId: string): Promise<{ ok: true; messages: OfficeMessageItem[] } | { ok: false; message: string }> {
  const office = await checkOfficeAccess()
  if (!office.ok) return { ok: false, message: 'Office access required.' }
  if (dataSource() === 'mock') return { ok: true, messages: [] }

  const sb = createServerSupabase()!
  const { data: thread } = await sb
    .from('office_threads')
    .select('id, admin_user_id, steward_user_id')
    .eq('id', threadId)
    .maybeSingle()
  if (!thread) return { ok: false, message: 'Conversation not found.' }

  // Mark incoming messages as read
  await sb
    .from('office_messages')
    .update({ read_at: new Date().toISOString() })
    .eq('thread_id', threadId)
    .neq('sender_user_id', office.userId)
    .is('read_at', null)

  const { data: rows } = await sb
    .from('office_messages')
    .select('id, thread_id, sender_user_id, body, attachment_path, attachment_name, attachment_mime, read_at, created_at')
    .eq('thread_id', threadId)
    .order('created_at', { ascending: true })
    .limit(300)

  const list = (rows ?? []) as {
    id: string
    thread_id: string
    sender_user_id: string
    body: string
    attachment_path: string | null
    attachment_name: string | null
    attachment_mime: string | null
    read_at: string | null
    created_at: string
  }[]

  const names = await lookupDisplayNames([thread.admin_user_id, thread.steward_user_id])

  const messages: OfficeMessageItem[] = await Promise.all(
    list.map(async m => {
      let attachmentUrl: string | null = null
      if (m.attachment_path) {
        const { data: signed } = await sb.storage
          .from('office-attachments')
          .createSignedUrl(m.attachment_path, 3600)
        attachmentUrl = signed?.signedUrl ?? null
      }
      return {
        id: m.id,
        threadId: m.thread_id,
        senderUserId: m.sender_user_id,
        senderName: names.get(m.sender_user_id)?.name ?? (m.sender_user_id === office.userId ? 'You' : 'Office'),
        isMine: m.sender_user_id === office.userId,
        body: m.body,
        attachmentName: m.attachment_name,
        attachmentMime: m.attachment_mime,
        attachmentUrl,
        readAt: m.read_at,
        createdAt: m.created_at,
      }
    }),
  )

  return { ok: true, messages }
}

export async function sendOfficeMessage(input: {
  threadId: string
  body: string
  attachment?: { bytes: Buffer; name: string; mime: string } | null
}): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const office = await checkOfficeAccess()
  if (!office.ok) return { ok: false, message: 'Office access required.' }
  if (dataSource() === 'mock') return { ok: false, message: 'Unavailable in demo mode.' }

  const body = input.body.trim().slice(0, 6000)
  if (!body && !input.attachment) {
    return { ok: false, message: 'Please type a message or attach a file.' }
  }

  const sb = createServerSupabase()!
  const { data: thread } = await sb
    .from('office_threads')
    .select('id')
    .eq('id', input.threadId)
    .maybeSingle()
  if (!thread) return { ok: false, message: 'Conversation not found.' }

  let attachmentPath: string | null = null
  let attachmentName: string | null = null
  let attachmentMime: string | null = null

  if (input.attachment) {
    const safeName = input.attachment.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 120) || 'attachment'
    const objectPath = `${input.threadId}/${crypto.randomUUID()}-${safeName}`
    const { error: upErr } = await sb.storage
      .from('office-attachments')
      .upload(objectPath, input.attachment.bytes, {
        contentType: input.attachment.mime || 'application/octet-stream',
        upsert: false,
      })
    if (upErr) {
      return { ok: false, message: 'Could not upload attachment: ' + upErr.message }
    }
    attachmentPath = objectPath
    attachmentName = input.attachment.name.slice(0, 160)
    attachmentMime = input.attachment.mime || 'application/octet-stream'
  }

  const { data, error } = await sb
    .from('office_messages')
    .insert({
      thread_id: input.threadId,
      sender_user_id: office.userId,
      body,
      attachment_path: attachmentPath,
      attachment_name: attachmentName,
      attachment_mime: attachmentMime,
    })
    .select('id')
    .single()

  if (error || !data) {
    return { ok: false, message: error?.message || 'Could not send message.' }
  }

  return { ok: true, id: (data as { id: string }).id }
}
