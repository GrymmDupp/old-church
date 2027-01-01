import { cookies } from 'next/headers'
import { createServiceSupabase } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth/session'
import { CLAIM_COOKIE, hashClaimToken } from '@/lib/beyond-the-veil/claim-links'
import ClaimActions from '@/components/beyond-the-veil/ClaimActions'
import ClaimReturnCookie from '@/components/beyond-the-veil/ClaimReturnCookie'

export const dynamic = 'force-dynamic'

type Preview = {
  status: string
  shop_name: string | null
  intended_role: string | null
  person_name: string | null
}

export default async function ClaimShopPage({
  params,
  searchParams,
}: {
  params: { token: string }
  searchParams?: { result?: string }
}) {
  const token = decodeURIComponent(params.token || '')
  const service = createServiceSupabase()
  let preview: Preview = { status: 'invalid', shop_name: null, intended_role: null, person_name: null }
  if (service && token.length >= 20 && token.length <= 128) {
    const { data } = await service.rpc('btv_shop_claim_preview', { p_token_hash: hashClaimToken(token) })
    const row = Array.isArray(data) ? data[0] : data
    if (row) preview = row as Preview
  }

  const session = await getSession()
  const result = searchParams?.result ?? ''
  let claimedByYou = false
  let claimedRole = preview.intended_role
  let claimedShop = preview.shop_name
  if (service && session && token.length >= 20 && token.length <= 128) {
    const { data: used } = await service
      .from('btv_shop_claims')
      .select('used_by, intended_role, shop_id')
      .eq('token_hash', hashClaimToken(token))
      .maybeSingle()
    if (used?.used_by === session.userId) {
      claimedByYou = true
      claimedRole = used.intended_role
      const { data: shop } = await service.from('btv_shops').select('name').eq('id', used.shop_id).maybeSingle()
      claimedShop = shop?.name ?? claimedShop
    }
  }
  const returnTo = '/beyond-the-veil/claim/' + encodeURIComponent(token)
  const open = preview.status === 'open' && result !== 'invalid' && result !== 'limited' && result !== 'already_owns'
  void cookies
  void CLAIM_COOKIE

  return (
    <section className="btv-panel" style={{ maxWidth: 680 }}>
      <ClaimReturnCookie path={returnTo} />
      <p className="btv-muted">Beyond the Veil</p>
      {claimedByYou ? (
        <>
          <h1>Your shop is ready</h1>
          <p>
            {claimedRole === 'shop_admin'
              ? 'Your account is now a shop admin for ' + (claimedShop || 'Beyond the Veil') + '. You can open Shop Admin to look after the shop.'
              : 'Your account now owns ' + (claimedShop || 'this shop') + '. You can open Maker Studio to look after your listings.'}
          </p>
          <a className="btv-btn" href={claimedRole === 'shop_admin' ? '/beyond-the-veil/admin/shop' : '/beyond-the-veil/dashboard'}>
            {claimedRole === 'shop_admin' ? 'Open Shop Admin' : 'Open Maker Studio'}
          </a>
        </>
      ) : !open ? (
        <>
          <h1>This link cannot be used</h1>
          <p>
            {result === 'limited'
              ? 'There have been too many tries for now. Please wait a little while, then ask Grymm for a new link if you still need one.'
              : result === 'already_owns'
                ? 'This account is already connected to a shop. Please ask Grymm if you need help with this claim.'
                : 'This link has already been used or has expired. Please ask Grymm for a new one.'}
          </p>
        </>
      ) : (
        <>
          <h1>Claim {preview.shop_name || 'your shop'}</h1>
          {preview.intended_role === 'shop_admin' ? (
            <p>
              Welcome{preview.person_name ? ', ' + preview.person_name : ''}. This link lets you claim shop admin access for {preview.shop_name || 'Beyond the Veil'}.
              Once you sign in or create an account, you can help look after the Beyond the Veil shop.
            </p>
          ) : (
            <p>
              Welcome{preview.person_name ? ', ' + preview.person_name : ''}. This link lets you claim {preview.shop_name || 'your maker shop'} at Beyond the Veil.
              Once you sign in or create an account, the shop becomes yours to look after in Maker Studio.
            </p>
          )}
          <ClaimActions
            token={token}
            signedIn={Boolean(session)}
            returnTo={returnTo}
            shopAdmin={preview.intended_role === 'shop_admin'}
          />
        </>
      )}
    </section>
  )
}
