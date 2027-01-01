'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { createServiceSupabase } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth/session'
import { claimPath, hashClaimToken, newClaimToken } from '@/lib/beyond-the-veil/claim-links'

async function requireAdmin() {
  const session = await getSession()
  if (!session || session.role !== 'admin') return null
  return session
}

export async function createClaimLinkAction(input: {
  shopId: string
  makerId: string | null
  shopAdminId: string | null
  intendedRole: 'maker_owner' | 'shop_admin'
}): Promise<{ ok: boolean; link?: string; message?: string }> {
  const session = await requireAdmin()
  if (!session) return { ok: false, message: 'Only an administrator can create claim links.' }
  const service = createServiceSupabase()
  if (!service) return { ok: false, message: 'Claim links are not available right now.' }

  let revoke = service
    .from('btv_shop_claims')
    .update({ revoked_at: new Date().toISOString() })
    .eq('shop_id', input.shopId)
    .is('used_at', null)
    .is('revoked_at', null)
  if (input.intendedRole === 'maker_owner' && input.makerId) revoke = revoke.eq('maker_id', input.makerId)
  if (input.intendedRole === 'shop_admin' && input.shopAdminId) revoke = revoke.eq('shop_admin_id', input.shopAdminId)
  const revoked = await revoke
  if (revoked.error) return { ok: false, message: 'The previous link could not be replaced. Please try again.' }

  const token = newClaimToken()
  const { error } = await service.from('btv_shop_claims').insert({
    token_hash: hashClaimToken(token),
    shop_id: input.shopId,
    maker_id: input.intendedRole === 'maker_owner' ? input.makerId : null,
    shop_admin_id: input.intendedRole === 'shop_admin' ? input.shopAdminId : null,
    intended_role: input.intendedRole,
    created_by: session.userId,
    expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  })
  if (error) return { ok: false, message: 'The claim link could not be created. Please try again.' }

  revalidatePath('/admin/shop')
  revalidatePath('/beyond-the-veil/admin/shop')
  const host = headers().get('x-forwarded-host') || headers().get('host') || 'app.theoldchurchwiththepurpledoor.com'
  const proto = headers().get('x-forwarded-proto') || (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https')
  return { ok: true, link: proto + '://' + host + claimPath(token) }
}

export async function revokeClaimLinkAction(claimId: string): Promise<{ ok: boolean; message?: string }> {
  const session = await requireAdmin()
  if (!session) return { ok: false, message: 'Only an administrator can revoke claim links.' }
  const service = createServiceSupabase()
  if (!service || !claimId) return { ok: false, message: 'That link could not be revoked.' }
  const { error } = await service
    .from('btv_shop_claims')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', claimId)
    .is('used_at', null)
    .is('revoked_at', null)
  if (error) return { ok: false, message: 'That link could not be revoked. Please try again.' }
  revalidatePath('/admin/shop')
  revalidatePath('/beyond-the-veil/admin/shop')
  return { ok: true }
}
