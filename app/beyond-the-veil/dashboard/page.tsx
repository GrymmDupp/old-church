import type { Metadata } from 'next'
import { btvSocialMetadata } from '@/lib/beyond-the-veil/metadata'
import { getBtvViewerContext, getMakerDashboardData } from '@/lib/data/beyond-the-veil'
import { createServiceSupabase } from '@/lib/supabase/server'
import { dismissMakerWelcomeAction } from './studio-actions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Maker Studio · Beyond the Veil',
  ...btvSocialMetadata('Maker Studio · Beyond the Veil', 'An Old World Shoppe For The Old World Wytch', '/beyond-the-veil/dashboard'),
}

export default async function MakerDashboardPage() {
  const viewer = await getBtvViewerContext()

  if (!viewer.signedIn) {
    return (
      <section className="btv-panel" style={{ maxWidth: 680 }}>
        <h1>Maker Studio</h1>
        <p>Please sign in to look after your shop.</p>
        <a href="/login?next=%2Fbeyond-the-veil%2Fdashboard" className="btv-btn">Sign in</a>
      </section>
    )
  }

  if (!viewer.maker) {
    if (viewer.isShopAdmin) {
      return (
        <section className="btv-panel" style={{ maxWidth: 680 }}>
          <h1>Beyond the Veil shop admin</h1>
          <p>Your shop admin tools are in their own space.</p>
          <a href="/beyond-the-veil/admin" className="btv-btn">Open shop admin</a>
        </section>
      )
    }
    return (
      <section className="btv-panel" style={{ maxWidth: 680 }}>
        <h1>Open your shop</h1>
        <p>You do not have a shop yet. Tell us a little about what you make, and once the shop team says yes, you can set up your shop right here.</p>
        <a href="/beyond-the-veil/apply" className="btv-btn">Open your shop</a>
      </section>
    )
  }

  const { orders } = await getMakerDashboardData(viewer.maker.id)
  const newCount = orders.filter(o => o.status === 'new').length
  const sb = createServiceSupabase()
  const { data: pref } = sb
    ? await sb.from('btv_makers').select('welcome_dismissed').eq('id', viewer.maker.id).maybeSingle()
    : { data: null }
  const showWelcome = !pref?.welcome_dismissed

  return (
    <>
      <h1>{viewer.maker.studioName}</h1>
      <p className="btv-muted">Choose what you would like to do.</p>

      {showWelcome && (
        <section className="btv-panel btv-welcome" aria-labelledby="maker-welcome-title">
          <h2 id="maker-welcome-title">Welcome to your shop</h2>
          <ol>
            <li>Add a piece with a photo, a name, and a price. If you do not know the price yet, leave it blank.</li>
            <li>Open My pieces to show or hide a piece in the shop, or to edit it.</li>
            <li>Check Questions &amp; reservations when a shopper writes to you.</li>
          </ol>
          <form action={dismissMakerWelcomeAction}>
            <button type="submit" className="btv-btn">Got it</button>
          </form>
        </section>
      )}

      {viewer.maker.approvalStatus !== 'approved' && (
        <section className="btv-panel">
          <p style={{ margin: 0 }}>Thank you for applying. As soon as the shop team says yes, you can add your pieces here.</p>
        </section>
      )}

      <div className="btv-tile-grid">
        <a className="btv-tile" href="/beyond-the-veil/dashboard/add">
          <span className="btv-tile-title">Add a piece</span>
          <span>Add photos, a name, and a price.</span>
        </a>
        <a className="btv-tile" href="/beyond-the-veil/dashboard/pieces">
          <span className="btv-tile-title">My pieces</span>
          <span>See your pieces, and choose what shoppers can see.</span>
        </a>
        <a className="btv-tile" href="/beyond-the-veil/dashboard/questions">
          <span className="btv-tile-title">Questions &amp; reservations</span>
          <span>Read notes from shoppers.</span>
          {newCount > 0 && <em className="btv-count">{newCount} new</em>}
        </a>
        <a className="btv-tile" href="/beyond-the-veil/dashboard/shop">
          <span className="btv-tile-title">My shop page</span>
          <span>Edit your name, photo, and story.</span>
        </a>
      </div>
    </>
  )
}
