import { getBtvViewerContext, getShopAdminDashboardData } from '@/lib/data/beyond-the-veil'
import { createServerSupabase, createServiceSupabase } from '@/lib/supabase/server'
import MakerOwnerEmails, { type MakerOwnerEmailRow } from '@/components/beyond-the-veil/MakerOwnerEmails'
import { updateMakerApprovalAction } from '@/app/admin/shop/actions'
import ClaimLinksAdmin, { type ClaimLinkRow } from '@/components/beyond-the-veil/ClaimLinksAdmin'

export const dynamic = 'force-dynamic'

export default async function AdminMakersPage() {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.isShopAdmin) {
    return <section className="btv-panel"><h1>Makers</h1><p>Please sign in with a shop admin account.</p></section>
  }
  const { makers } = await getShopAdminDashboardData()
  const sessionClient = createServerSupabase()
  const ownerResult = sessionClient ? await sessionClient.rpc('btv_admin_maker_owner_emails') : null
  const ownerRows = (ownerResult?.data ?? []) as MakerOwnerEmailRow[]
  const claimRows: ClaimLinkRow[] = []
  if (viewer.role === 'admin') {
    const service = createServiceSupabase()
    if (service) {
      const [shopsRes, makersRes, adminsRes, claimsRes] = await Promise.all([
        service.from('btv_shops').select('id,name,shop_kind'),
        service.from('btv_makers').select('id,shop_id,studio_name,display_name,user_id'),
        service.from('btv_shop_admins').select('id,display_name,user_id'),
        service.from('btv_shop_claims').select('id,maker_id,shop_admin_id,expires_at,used_at,revoked_at'),
      ])
      const shops = shopsRes.data ?? []
      const claims = claimsRes.data ?? []
      const now = Date.now()
      const activeFor = (pred: (c: { maker_id: string | null; shop_admin_id: string | null }) => boolean) =>
        claims.find(c => !c.used_at && !c.revoked_at && new Date(c.expires_at).getTime() > now && pred(c)) ?? null
      const maryann = (adminsRes.data ?? []).find(row => row.id === 'a3e274e8-9f97-4a43-9dce-118e1a362c57')
      const anchor = shops.find(shop => shop.shop_kind === 'anchor')
      if (maryann && anchor) {
        const active = activeFor(c => c.shop_admin_id === maryann.id)
        claimRows.push({
          key: 'admin-' + maryann.id,
          shopId: anchor.id,
          makerId: null,
          shopAdminId: maryann.id,
          intendedRole: 'shop_admin',
          shopName: anchor.name,
          personName: maryann.display_name + ' · shop admin',
          claimed: Boolean(maryann.user_id),
          activeClaimId: active?.id ?? null,
          status: maryann.user_id ? 'Claimed by ' + maryann.display_name : active ? 'Link active until ' + new Date(active.expires_at).toLocaleDateString('en-US', { timeZone: 'America/Detroit', month: 'long', day: 'numeric', year: 'numeric' }) : 'Unclaimed',
        })
      }
      for (const maker of makersRes.data ?? []) {
        const shop = shops.find(s => s.id === maker.shop_id)
        if (!shop) continue
        const active = activeFor(c => c.maker_id === maker.id)
        claimRows.push({
          key: 'maker-' + maker.id,
          shopId: shop.id,
          makerId: maker.id,
          shopAdminId: null,
          intendedRole: 'maker_owner',
          shopName: maker.studio_name || shop.name,
          personName: maker.display_name || maker.studio_name,
          claimed: Boolean(maker.user_id),
          activeClaimId: active?.id ?? null,
          status: maker.user_id ? 'Claimed by ' + (maker.display_name || maker.studio_name) : active ? 'Link active until ' + new Date(active.expires_at).toLocaleDateString('en-US', { timeZone: 'America/Detroit', month: 'long', day: 'numeric', year: 'numeric' }) : 'Unclaimed',
        })
      }
    }
  }

  return (
    <>
      <p><a href="/beyond-the-veil/admin">Back to shop admin</a></p>
      <h1>Makers</h1>
      <div className="btv-piece-list">
        {makers.map(maker => (
          <section key={maker.id} className="btv-panel">
            <h2>{maker.studioName}</h2>
            <p className="btv-muted">{maker.displayName}</p>
            <p>{maker.approvalStatus === 'approved' ? 'Approved' : maker.approvalStatus === 'pending' ? 'Waiting for a yes' : 'Not shown right now'}</p>
            {maker.approvalStatus === 'pending' && (
              <form action={updateMakerApprovalAction}>
                <input type="hidden" name="makerId" value={maker.id} />
                <input type="hidden" name="shopId" value={maker.shopId ?? ''} />
                <input type="hidden" name="approvalStatus" value="approved" />
                <button type="submit" className="btv-btn">Approve</button>
              </form>
            )}
          </section>
        ))}
      </div>
      <MakerOwnerEmails rows={ownerRows} unavailable={!ownerResult || Boolean(ownerResult.error)} />
      {viewer.role === 'admin' && (
        <section className="btv-panel" id="claim-links">
          <h2>Claim links</h2>
          <ClaimLinksAdmin rows={claimRows} />
        </section>
      )}
    </>
  )
}
