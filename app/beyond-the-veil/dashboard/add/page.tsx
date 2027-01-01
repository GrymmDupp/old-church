import { getBtvViewerContext } from '@/lib/data/beyond-the-veil'
import { createMakerProductAction } from '@/app/beyond-the-veil/actions'
import RelatedCompendiumPicker from '@/components/beyond-the-veil/RelatedCompendiumPicker'
import { compendiumChoices } from '@/lib/shop/related-products'
import MakerLinkField from '@/components/beyond-the-veil/MakerLinkField'
import CategorySelect from '@/components/beyond-the-veil/CategorySelect'

export const dynamic = 'force-dynamic'

const CATEGORIES = ['Botanical Soap', 'Candles', 'Jewelry', 'Fine Art Print', 'Herbs & Teas', 'Home & Altar', 'Crystals & Stones', 'Books & Journals', 'Incense', 'Kitchen & Home', 'Curios & Oddities', 'Other']

export default async function AddPiecePage({ searchParams }: { searchParams?: { notice?: string } }) {
  const viewer = await getBtvViewerContext()
  if (!viewer.maker || viewer.maker.approvalStatus !== 'approved') {
    return (
      <section className="btv-panel">
        <h1>Add a piece</h1>
        <p>Please sign in to your shop first.</p>
        <a href="/beyond-the-veil/dashboard" className="btv-btn">Back to Maker Studio</a>
      </section>
    )
  }

  return (
    <>
      <p><a href="/beyond-the-veil/dashboard">Back to Maker Studio</a></p>
      <h1>Add a piece</h1>
      <p className="btv-muted">Start with photos. If you do not know the price yet, leave the price blank.</p>
      <form action={createMakerProductAction} className="btv-panel btv-simple-form">
        <input type="hidden" name="returnTo" value="pieces" />
        <div className="btv-field">
          <label htmlFor="photos">Photos</label>
          <input id="photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple />
          <span className="btv-muted">You can choose more than one photo.</span>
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
          <MakerLinkField id="story" name="story" label="" multiline placeholder="A few sentences about this piece." />
        </div>

        <details className="btv-more">
          <summary>More options</summary>
          <div className="btv-field">
            <label htmlFor="subtitle">One-line summary</label>
            <input id="subtitle" name="subtitle" />
          </div>
          <div className="btv-field">
            <label htmlFor="ingredientsMaterials">Materials</label>
            <textarea id="ingredientsMaterials" name="ingredientsMaterials" />
          </div>
          <div className="btv-field">
            <label htmlFor="sizeWeight">Size or weight</label>
            <input id="sizeWeight" name="sizeWeight" />
          </div>
          <div className="btv-field">
            <label htmlFor="onlineQty">How many are available</label>
            <input id="onlineQty" name="onlineQty" type="number" min={0} defaultValue={1} />
          </div>
          <label><input type="checkbox" name="madeToOrder" /> Made to order</label>
          <label><input type="checkbox" name="consultFirst" /> Ask shoppers to check with you first</label>
          <div className="btv-field">
            <label htmlFor="moonTags">Moon words</label>
            <input id="moonTags" name="moonTags" placeholder="Full Moon" />
          </div>
          <div className="btv-field">
            <label htmlFor="botanicalTags">Plant words</label>
            <input id="botanicalTags" name="botanicalTags" placeholder="Lavender" />
          </div>
          <RelatedCompendiumPicker choices={compendiumChoices()} selected={[]} />
          <div className="btv-field">
            <label htmlFor="allergenSafetyNotes">Safety notes</label>
            <input id="allergenSafetyNotes" name="allergenSafetyNotes" />
          </div>
        </details>

        <button type="submit" name="publishNow" value="on" className="btv-btn">Publish</button>
      </form>
    </>
  )
}
