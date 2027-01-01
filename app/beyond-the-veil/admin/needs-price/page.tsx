import { getBtvViewerContext, getShopAdminDashboardData } from '@/lib/data/beyond-the-veil'
import ShopPriceReview from '@/components/beyond-the-veil/ShopPriceReview'

export const dynamic = 'force-dynamic'

export default async function NeedsPricePage({ searchParams }: { searchParams?: { review?: string; item?: string } }) {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.isShopAdmin) {
    return (
      <section className="btv-panel">
        <h1>Needs a price</h1>
        <p>Please sign in with a shop admin account.</p>
        <a className="btv-btn" href="/login?next=%2Fbeyond-the-veil%2Fadmin">Sign in</a>
      </section>
    )
  }
  const { products } = await getShopAdminDashboardData()
  return (
    <>
      <p><a href="/beyond-the-veil/admin">Back to shop admin</a></p>
      <h1>Needs a price</h1>
      <p className="btv-muted">Type a price, then choose Publish.</p>
      <ShopPriceReview products={products} filter="needs-price" returnTo="needs-price" review={typeof searchParams?.review === 'string' ? searchParams.review : undefined} />
    </>
  )
}
