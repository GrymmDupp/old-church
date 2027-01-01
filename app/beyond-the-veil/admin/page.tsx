import { getBtvViewerContext } from '@/lib/data/beyond-the-veil'

export const dynamic = 'force-dynamic'

export default async function BtvAdminHome() {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.isShopAdmin) {
    return (
      <section className="btv-panel">
        <h1>Beyond the Veil shop admin</h1>
        <p>Please sign in with a shop admin account.</p>
        <a className="btv-btn" href="/login?next=%2Fbeyond-the-veil%2Fadmin">Sign in</a>
      </section>
    )
  }

  return (
    <>
      <h1>Beyond the Veil shop admin</h1>
      <p className="btv-muted">Choose what you would like to do.</p>
      <div className="btv-tile-grid">
        <a className="btv-tile" href="/beyond-the-veil/admin/questions"><span className="btv-tile-title">Questions &amp; reservations</span><span>Read notes from shoppers.</span></a>
        <a className="btv-tile" href="/beyond-the-veil/admin/needs-price"><span className="btv-tile-title">Needs a price</span><span>Add a price and publish.</span></a>
        <a className="btv-tile" href="/beyond-the-veil/admin/add"><span className="btv-tile-title">Add a house piece</span><span>Add a Beyond the Veil piece.</span></a>
        <a className="btv-tile" href="/beyond-the-veil/admin/makers"><span className="btv-tile-title">Makers</span><span>See makers, claim links, and applications.</span></a>
        <a className="btv-tile" href="/beyond-the-veil/admin/settings"><span className="btv-tile-title">Shop settings</span><span>Hours, the banner, and the seasonal shelf.</span></a>
      </div>
      <p style={{ marginTop: 24 }}><a href="/beyond-the-veil/admin/shop">More tools</a></p>
    </>
  )
}
