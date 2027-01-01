'use server'

import { redirect } from 'next/navigation'
import { createServiceSupabase } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth/session'
import { hashClaimToken } from '@/lib/beyond-the-veil/claim-links'

export async function redeemClaimAction(formData: FormData) {
  const token = String(formData.get('token') ?? '')
  const path = '/beyond-the-veil/claim/' + encodeURIComponent(token)
  const session = await getSession()
  if (!session) redirect('/login?next=' + encodeURIComponent(path))

  const service = createServiceSupabase()
  if (!service || token.length < 20 || token.length > 128) redirect(path + '?result=invalid')

  const { data, error } = await service.rpc('btv_redeem_shop_claim', {
    p_token_hash: hashClaimToken(token),
    p_user_id: session.userId,
  })
  if (error) redirect(path + '?result=invalid')
  const result = typeof data === 'string' ? data : 'invalid'
  if (result === 'ok') redirect(path + '?result=ok')
  if (result === 'limited') redirect(path + '?result=limited')
  if (result === 'already_owns') redirect(path + '?result=already_owns')
  redirect(path + '?result=invalid')
}
