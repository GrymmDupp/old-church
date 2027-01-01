import 'server-only'
import { createServerSupabase, createServiceSupabase } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth/session'
import { dataSource } from './source'

export type MinorProfileStatus = {
  userId: string
  role: string
  isMinor: boolean
  guardianEmail: string | null
  guardianStatus: 'not_required' | 'pending' | 'confirmed'
  guardianUserId: string | null
  birthDate: string | null
  isConfirmedTeen: boolean
  isConfirmedGuardian: boolean
  canAccessTeenSeekers: boolean
  canModerateTeenSeekers: boolean
}

export type TeenSeekersPost = {
  id: string
  userId: string
  authorName: string
  authorRoleBadge: 'teen' | 'guardian' | 'steward' | 'admin'
  body: string
  createdAt: string
}

export type PendingGuardianRow = {
  minorUserId: string
  displayName: string | null
  email: string | null
  birthDate: string | null
  guardianEmail: string | null
  guardianStatus: 'pending' | 'confirmed'
  guardianConfirmedAt: string | null
  createdAt: string
  token: string | null
}

function calcAge(birthDate: string | null): number | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null
  const [y, m, d] = birthDate.split('-').map(Number)
  const now = new Date()
  let age = now.getUTCFullYear() - y
  const monthDiff = now.getUTCMonth() + 1 - m
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < d)) age--
  return age
}

export async function getMinorProfileStatus(): Promise<MinorProfileStatus | null> {
  if (dataSource() === 'mock') return null
  const session = await getSession()
  if (!session) return null
  const sb = createServerSupabase()
  if (!sb) return null

  const { data: prof } = await sb
    .from('profiles')
    .select('role, is_minor, guardian_email, guardian_status, guardian_user_id, birth_date')
    .eq('user_id', session.userId)
    .maybeSingle()

  const role = (prof?.role as string | undefined) ?? session.role
  const isMinor = Boolean(prof?.is_minor)
  const guardianStatus = ((prof?.guardian_status as MinorProfileStatus['guardianStatus'] | undefined) ?? 'not_required')
  const birthDate = (prof?.birth_date as string | null | undefined) ?? null
  const age = calcAge(birthDate)
  const isConfirmedTeen = isMinor && guardianStatus === 'confirmed' && (age === null || (age >= 14 && age < 18))

  const [canAccessRes] = await Promise.all([
    sb.rpc('can_access_teen_seekers', { p_user_id: session.userId }),
  ])
  const canAccessTeenSeekers = Boolean(canAccessRes.data)
  const canModerateTeenSeekers = role === 'admin' || role === 'steward'
  const isConfirmedGuardian = !isMinor && !canModerateTeenSeekers && canAccessTeenSeekers

  return {
    userId: session.userId,
    role,
    isMinor,
    guardianEmail: (prof?.guardian_email as string | null | undefined) ?? null,
    guardianStatus,
    guardianUserId: (prof?.guardian_user_id as string | null | undefined) ?? null,
    birthDate,
    isConfirmedTeen,
    isConfirmedGuardian,
    canAccessTeenSeekers,
    canModerateTeenSeekers,
  }
}

export async function listTeenSeekersPosts(limit = 60): Promise<TeenSeekersPost[]> {
  if (dataSource() === 'mock') return []
  const sb = createServerSupabase()
  if (!sb) return []
  const { data, error } = await sb
    .from('teen_seekers_posts')
    .select('id, user_id, author_name, author_role_badge, body, created_at')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error || !data) return []
  return data.map((r: any) => ({
    id: r.id,
    userId: r.user_id,
    authorName: r.author_name,
    authorRoleBadge: r.author_role_badge,
    body: r.body,
    createdAt: r.created_at,
  }))
}

export async function createTeenSeekersPost(rawBody: string): Promise<{ ok: true; post: TeenSeekersPost } | { ok: false; message: string }> {
  const status = await getMinorProfileStatus()
  if (!status || !status.canAccessTeenSeekers) {
    return { ok: false, message: 'Only Teen Seekers members, their confirmed guardians, and church stewards can post here.' }
  }
  const body = rawBody.trim()
  if (!body || body.length > 2000) {
    return { ok: false, message: 'Please write a message between 1 and 2,000 characters.' }
  }
  const sb = createServerSupabase()
  if (!sb) return { ok: false, message: 'Unable to connect right now.' }

  const session = await getSession()
  const authorName = (session?.displayName?.trim() || (status.isMinor ? 'Teen Seeker' : status.role === 'admin' ? 'Church Admin' : status.role === 'steward' ? 'Steward' : 'Guardian')).slice(0, 80)
  const badge: TeenSeekersPost['authorRoleBadge'] =
    status.role === 'admin' ? 'admin'
      : status.role === 'steward' ? 'steward'
        : status.isMinor ? 'teen'
          : 'guardian'

  const { data, error } = await sb
    .from('teen_seekers_posts')
    .insert({
      user_id: status.userId,
      author_name: authorName,
      author_role_badge: badge,
      body,
    })
    .select('id, user_id, author_name, author_role_badge, body, created_at')
    .single()

  if (error || !data) {
    return { ok: false, message: error?.message || 'Could not post right now.' }
  }
  return {
    ok: true,
    post: {
      id: data.id,
      userId: data.user_id,
      authorName: data.author_name,
      authorRoleBadge: data.author_role_badge,
      body: data.body,
      createdAt: data.created_at,
    },
  }
}

export async function deleteTeenSeekersPost(postId: string): Promise<{ ok: boolean; message?: string }> {
  const sb = createServerSupabase()
  if (!sb) return { ok: false, message: 'Unable to connect right now.' }
  const { error } = await sb.from('teen_seekers_posts').delete().eq('id', postId)
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function listMinorAccountsForOffice(): Promise<PendingGuardianRow[]> {
  const session = await getSession()
  if (!session || (session.role !== 'admin' && session.role !== 'steward')) return []
  const svc = createServiceSupabase()
  if (!svc) return []

  const [{ data: profiles }, { data: tokens }] = await Promise.all([
    svc
      .from('profiles')
      .select('user_id, display_name, email, birth_date, guardian_email, guardian_status, guardian_confirmed_at, created_at')
      .eq('is_minor', true)
      .order('created_at', { ascending: false })
      .limit(100),
    svc
      .from('minor_guardian_confirmations')
      .select('minor_user_id, token'),
  ])

  const tokenByMinor = new Map<string, string>()
  for (const t of tokens ?? []) {
    tokenByMinor.set((t as any).minor_user_id, (t as any).token)
  }

  return (profiles ?? []).map((p: any) => ({
    minorUserId: p.user_id,
    displayName: p.display_name,
    email: p.email,
    birthDate: p.birth_date,
    guardianEmail: p.guardian_email,
    guardianStatus: p.guardian_status === 'confirmed' ? 'confirmed' : 'pending',
    guardianConfirmedAt: p.guardian_confirmed_at,
    createdAt: p.created_at,
    token: tokenByMinor.get(p.user_id) ?? null,
  }))
}

export async function lookupGuardianToken(token: string): Promise<{
  found: boolean
  alreadyConfirmed?: boolean
  teenName?: string
  guardianEmail?: string
}> {
  if (!token || token.length < 16) return { found: false }
  const svc = createServiceSupabase()
  if (!svc) return { found: false }

  const { data: link } = await svc
    .from('minor_guardian_confirmations')
    .select('minor_user_id, guardian_email, confirmed_at')
    .eq('token', token)
    .maybeSingle()

  if (!link) return { found: false }

  const { data: prof } = await svc
    .from('profiles')
    .select('display_name, guardian_status')
    .eq('user_id', link.minor_user_id)
    .maybeSingle()

  return {
    found: true,
    alreadyConfirmed: Boolean(link.confirmed_at) || prof?.guardian_status === 'confirmed',
    teenName: prof?.display_name || 'your teen',
    guardianEmail: link.guardian_email,
  }
}

export async function confirmGuardianByToken(token: string, typedEmail: string): Promise<{ ok: boolean; message: string }> {
  if (!token || token.length < 16) return { ok: false, message: 'That confirmation link is not valid.' }
  const svc = createServiceSupabase()
  if (!svc) return { ok: false, message: 'Service unavailable right now.' }

  const { data: link } = await svc
    .from('minor_guardian_confirmations')
    .select('id, minor_user_id, guardian_email, confirmed_at')
    .eq('token', token)
    .maybeSingle()

  if (!link) return { ok: false, message: 'We could not find that confirmation link.' }

  const cleanEmail = typedEmail.trim().toLowerCase()
  if (!cleanEmail || cleanEmail !== link.guardian_email.trim().toLowerCase()) {
    return { ok: false, message: 'Please enter the exact parent or guardian email address listed on the signup.' }
  }

  // Link to an existing adult account with this email if one exists
  const { data: adult } = await svc
    .from('profiles')
    .select('user_id')
    .ilike('email', cleanEmail)
    .eq('is_minor', false)
    .maybeSingle()

  const nowIso = new Date().toISOString()
  const { error: profErr } = await svc
    .from('profiles')
    .update({
      guardian_status: 'confirmed',
      guardian_confirmed_at: nowIso,
      guardian_user_id: adult?.user_id ?? null,
      updated_at: nowIso,
    })
    .eq('user_id', link.minor_user_id)
    .eq('is_minor', true)

  if (profErr) return { ok: false, message: 'Could not confirm right now. Please try again.' }

  await svc
    .from('minor_guardian_confirmations')
    .update({
      confirmed_at: link.confirmed_at ?? nowIso,
      confirmed_by_user_id: adult?.user_id ?? null,
    })
    .eq('id', link.id)

  return {
    ok: true,
    message: 'Thank you! Your teen’s account is now active. If you create or sign into an adult account with ' + cleanEmail + ', you will automatically be linked as their guardian and can view Teen Seekers and message them.',
  }
}

export async function staffConfirmGuardian(minorUserId: string): Promise<{ ok: boolean; message: string }> {
  const sb = createServerSupabase()
  if (!sb) return { ok: false, message: 'Unable to connect right now.' }
  const { data, error } = await sb.rpc('staff_confirm_minor_guardian', { p_minor_user_id: minorUserId })
  if (error) return { ok: false, message: error.message }
  if (!data) return { ok: false, message: 'Minor account not found.' }
  return { ok: true, message: 'Guardian confirmed and teen account is now active.' }
}
