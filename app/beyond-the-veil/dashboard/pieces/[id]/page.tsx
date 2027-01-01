import { getBtvViewerContext, getMakerDashboardData } from '@/lib/data/beyond-the-veil'
import { savePieceEditAction } from '../../studio-actions'
import MakerLinkField from '@/components/beyond-the-veil/MakerLinkField'

export const dynamic = 'force-dynamic'

export default async function EditPiecePage({ params }: { params: { id: string } }) {
  const viewer = await getBtvViewerContext()
  if (!viewer.maker) return <section className="btv-panel"><h1>Edit</h1><p>Please sign in to your shop first.</p></section>
  const { products } = await getMakerDashboardData(viewer.maker.id)
  const piece = products.find(p => p.id === params.id)
  if (!piece) return <section className="btv-panel"><h1>Edit</h1><p>That piece could not be found.</p><a href="/beyond-the-veil/dashboard/pieces">Back to My pieces</a></section>

  return (
    <>
      <p><a href="/beyond-the-veil/dashboard/pieces">Back to My pieces</a></p>
      <h1>Edit {piece.title}</h1>
      <form action={savePieceEditAction} className="btv-panel btv-simple-form">
        <input type="hidden" name="productId" value={piece.id} />
        {piece.photos[0] && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={piece.photos[0]} alt="" style={{ width: 160, borderRadius: 12 }} />
        )}
        <div className="btv-field">
          <label htmlFor="photos">Add photos</label>
          <input id="photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple />
        </div>
        <div className="btv-field">
          <label htmlFor="title">Name</label>
          <input id="title" name="title" required defaultValue={piece.title} />
        </div>
        <div className="btv-field">
          <label htmlFor="priceDollars">Price</label>
          <input id="priceDollars" name="priceDollars" type="number" step="0.01" min="0" defaultValue={piece.pricePending || piece.priceCents === null ? '' : (piece.priceCents / 100).toFixed(2)} placeholder="Leave blank for Price pending" />
        </div>
        <div className="btv-field">
          <label htmlFor="category">Category</label>
          <input id="category" name="category" defaultValue={piece.category} />
        </div>
        <div className="btv-field">
          <label htmlFor="story">Short description</label>
          <MakerLinkField id="story" name="story" label="" multiline defaultValue={piece.story ?? ''} />
        </div>
        <button type="submit" className="btv-btn">Save</button>
      </form>
    </>
  )
}
