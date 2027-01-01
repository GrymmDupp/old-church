import { getBtvViewerContext } from '@/lib/data/beyond-the-veil'
import { createHouseProductAction } from '@/app/admin/shop/actions'
import CategorySelect from '@/components/beyond-the-veil/CategorySelect'

export const dynamic = 'force-dynamic'

const CATEGORIES = ['Herbs & Botanicals', 'Candles', 'Tools', 'Jewelry', 'Books & Journals', 'Bags & Clothing', 'Dolls & Curiosities', 'Incense', 'Oils', 'Tea Things & Glassware', 'Home & Altar', 'Readings & Services']

export default async function AddHousePiecePage({ searchParams }: { searchParams?: { notice?: string } }) {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.isShopAdmin) {
    return <section className="btv-panel"><h1>Add a house piece</h1><p>Please sign in with a shop admin account.</p></section>
  }
  return (
    <>
      <p><a href="/beyond-the-veil/admin">Back to shop admin</a></p>
      <h1>Add a house piece</h1>
      <p className="btv-muted">Seller: Beyond the Veil. If you do not know the price yet, leave the price blank.</p>
      <form action={createHouseProductAction} className="btv-panel btv-simple-form">
        <input type="hidden" name="returnTo" value="admin" />
        <div className="btv-field">
          <label htmlFor="photo">Photos</label>
          <input id="photos" name="photos" multiple type="file" accept="image/jpeg,image/png,image/webp,image/gif" />
        </div>
        <div className="btv-field">
          <label htmlFor="title">Name</label>
          <input id="title" name="title" required />
        </div>
        <div className="btv-field">
          <label htmlFor="priceDollars">Price</label>
          <input id="priceDollars" name="priceDollars" type="number" step="0.01" min="0" placeholder="Leave blank for Price pending" />
        </div>
        <div className="btv-field">
          <label htmlFor="category">Category</label>
          <CategorySelect categories={CATEGORIES} initiallyMissing={searchParams?.notice === 'category'} />
        </div>
        <div className="btv-field">
          <label htmlFor="story">Short description</label>
          <textarea id="story" name="story" />
        </div>
        <details className="btv-more">
          <summary>More options</summary>
          <div className="btv-field">
            <label htmlFor="ingredientsMaterials">Materials</label>
            <textarea id="ingredientsMaterials" name="ingredientsMaterials" />
          </div>
          <label><input type="checkbox" name="madeToOrder" /> Made to order</label>
          <label><input type="checkbox" name="consultFirst" /> Ask shoppers to check with the shop first</label>
        </details>
        <button type="submit" name="publishNow" value="on" className="btv-btn">Publish</button>
      </form>
    </>
  )
}
