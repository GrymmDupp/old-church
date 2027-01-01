import { getBtvViewerContext, getMakerDashboardData } from '@/lib/data/beyond-the-veil'
import { productPriceLabel } from '@/lib/beyond-the-veil/types'
import { setPieceVisibilityAction } from '../studio-actions'

export const dynamic = 'force-dynamic'

export default async function MyPiecesPage({ searchParams }: { searchParams?: { notice?: string } }) {
  const viewer = await getBtvViewerContext()
  if (!viewer.maker) {
    return <section className="btv-panel"><h1>My pieces</h1><p>Please sign in to your shop first.</p></section>
  }
  const { products } = await getMakerDashboardData(viewer.maker.id)

  return (
    <>
      <p><a href="/beyond-the-veil/dashboard">Back to Maker Studio</a></p>
      <h1>My pieces</h1>
      {searchParams?.notice === 'listing-private-links' && <p role="status">Your piece is saved. A store link you included is kept private and is not shown to shoppers.</p>}
      {searchParams?.notice === 'photo-error' && <p role="alert">That photo could not be added. Please try a different photo.</p>}
      <p className="btv-muted">Turn a piece on to show it in the shop. Turn it off to hide it.</p>
      {products.length === 0 ? (
        <section className="btv-panel">
          <p>You have not added a piece yet.</p>
          <a href="/beyond-the-veil/dashboard/add" className="btv-btn">Add a piece</a>
        </section>
      ) : (
        <ul className="btv-piece-list">
          {products.map(p => {
            const shown = p.status === 'published'
            return (
              <li key={p.id} className="btv-piece-row">
                {p.photos[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.photos[0]} alt="" />
                ) : <div className="btv-piece-empty">No photo yet</div>}
                <div>
                  <strong>{p.title}</strong>
                  <p className="btv-muted">{productPriceLabel(p)}</p>
                  <p className="btv-muted">{shown ? 'Shown in the shop' : 'Hidden from the shop'}</p>
                  <div className="btv-piece-actions">
                    <form action={setPieceVisibilityAction}>
                      <input type="hidden" name="productId" value={p.id} />
                      <input type="hidden" name="show" value={shown ? 'no' : 'yes'} />
                      <button type="submit" className="btv-switch" aria-pressed={shown}>
                        {shown ? 'On' : 'Off'}
                      </button>
                    </form>
                    <a className="btv-btn btv-btn-secondary" href={'/beyond-the-veil/dashboard/pieces/' + p.id}>Edit</a>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
