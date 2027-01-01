import { BTV_BARTER_ENABLED } from '@/lib/beyond-the-veil/types'
import type { Metadata } from 'next'
import { btvSocialMetadata } from '@/lib/beyond-the-veil/metadata'
import { getBtvViewerContext, getMakerDashboardData } from '@/lib/data/beyond-the-veil'
import { formatPriceCents } from '@/lib/beyond-the-veil/types'
import { createMakerProductAction, updateMakerListingAction, updateMakerOrderStatusAction, updateMakerShopAction } from '../actions'
import MakerLinkField from '@/components/beyond-the-veil/MakerLinkField'
import { OUTSIDE_STORE_NOTE, publicMakerLinks } from '@/lib/beyond-the-veil/maker-links'
import RelatedCompendiumPicker from '@/components/beyond-the-veil/RelatedCompendiumPicker'
import { compendiumChoices } from '@/lib/shop/related-products'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Maker Studio · Beyond the Veil',
  ...btvSocialMetadata('Maker Studio · Beyond the Veil', 'An Old World Shoppe For The Old World Wytch', '/beyond-the-veil/dashboard'),
}

const NOTICES: Record<string, string> = {
  'shop-saved': 'Your shop details are saved. Shoppers will see them on your public storefront.',
  'published': 'Your listing is published. Shoppers can see it on your storefront now.',
  'unpublished': 'Your listing is hidden from shoppers for now. You can publish it again anytime.',
  'photo-saved': 'Your photo is saved.',
  'photo-error': 'We could not use that photo. Please choose a JPG, PNG, WebP, or GIF photo under 10 MB.',
  'save-error': 'We could not save that just now. Please try again.',
  'name-missing': 'Please give your shop a name with at least two letters.',
  'shop-private-links': 'Your shop details are saved. ' + OUTSIDE_STORE_NOTE + ' Only our shop team can see the outside store link.',
  'listing-private-links': 'Your listing is saved. ' + OUTSIDE_STORE_NOTE + ' Only our shop team can see the outside store link.',
  'link-error': 'Please check the web addresses you entered. Try a full address, such as https://www.example.com.',
}

export default async function MakerDashboardPage({ searchParams }: { searchParams?: { notice?: string } }) {
  const notice = searchParams?.notice ? NOTICES[searchParams.notice] : undefined
  const viewer = await getBtvViewerContext()

  if (!viewer.signedIn) {
    return (
      <section className="btv-panel" style={{ maxWidth: 680 }}>
        <h1>Maker Studio</h1>
        <p style={{ margin: 0 }}>Please sign in to manage your storefront and orders.</p>
        <div>
          <a href="/login" className="btv-btn">Sign in</a>
        </div>
      </section>
    )
  }

  if (!viewer.maker) {
    return (
      <section className="btv-panel" style={{ maxWidth: 680 }}>
        <h1>Open your shop</h1>
        <p style={{ margin: 0 }}>You do not have a shop yet. Tell us a little about what you make, and once the shop team says yes, you can set up your shop right here.</p>
        <div>
          <a href="/beyond-the-veil/apply" className="btv-btn">Open your shop</a>
        </div>
      </section>
    )
  }

  const { products, orders, shop } = await getMakerDashboardData(viewer.maker.id)
  const approved = viewer.maker.approvalStatus === 'approved'

  return (
    <>
      <section className="btv-hero">
        <div className="btv-badges">
          <span className="btv-badge">Status: {viewer.maker.approvalStatus}</span>
          {viewer.maker.isPurpleDoorArtisan && (
            <span className="btv-badge btv-badge-artisan">Purple Door Artisan</span>
          )}
          <span className="btv-badge">{viewer.maker.town}</span>
        </div>
        <h1>{viewer.maker.studioName}: Maker Studio</h1>
        <p className="btv-hero-lead">
          Set up your shop, add listings with photos, publish them when you are ready, and answer reservations and questions.
        </p>
        {viewer.maker.approvalStatus === 'approved' && (
          <div>
            <a href={'/beyond-the-veil/makers/' + encodeURIComponent(viewer.maker.slug)} className="btv-btn btv-btn-secondary">
              View public storefront
            </a>
          </div>
        )}
      </section>

      {notice && (
        <p className="btv-panel" role="status" style={{ margin: 0, borderColor: '#d4a496' }}>{notice}</p>
      )}

      {!approved && (
        <section className="btv-panel">
          <h2>Your shop is waiting for a quick hello from the shop team</h2>
          <p style={{ margin: 0 }}>Thank you for applying. As soon as your shop is approved, you can add your logo, photos, and listings here. You do not need to do anything else right now.</p>
        </section>
      )}

      {approved && (
        <section id="your-shop" aria-labelledby="your-shop-title" className="btv-panel">
          <h2 id="your-shop-title">Your shop</h2>
          <p className="btv-muted" style={{ margin: 0 }}>Choose the name shoppers will see, tell them about your craft, and add a photo or logo.</p>
          <form action={updateMakerShopAction} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="btv-field">
              <label htmlFor="shopName">Shop name</label>
              <input id="shopName" name="shopName" required defaultValue={shop?.name ?? viewer.maker.studioName} />
            </div>
            <MakerLinkField id="shopBio" name="shopBio" label="About your shop" multiline defaultValue={shop?.description ?? viewer.maker.bio ?? ''} placeholder="Tell shoppers a little about you and what you make." />
            {([
              ['facebook', 'facebookUrl', 'Facebook (optional)', 'https://facebook.com/...'],
              ['instagram', 'instagramUrl', 'Instagram (optional)', 'https://instagram.com/...'],
              ['tiktok', 'tiktokUrl', 'TikTok (optional)', 'https://tiktok.com/@...'],
              ['website', 'websiteUrl', 'Personal website (optional)', 'https://www.example.com'],
            ] as const).map(([key, field, label, placeholder]) => (
              <MakerLinkField
                key={key}
                id={field}
                name={field}
                label={label}
                placeholder={placeholder}
                defaultValue={publicMakerLinks(viewer.maker?.externalLinks ?? {})[key] ?? ''}
              />
            ))}
            <div className="btv-field">
              <label htmlFor="logo">Shop photo or logo</label>
              {shop?.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shop.logoUrl} alt="Your current shop photo" style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 16, border: '1px solid rgba(212,164,150,0.45)' }} />
              )}
              <input id="logo" name="logo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" />
              <span className="btv-muted" style={{ fontSize: '0.9rem' }}>JPG, PNG, WebP, or GIF, up to 10 MB.</span>
              {shop?.logoUrl && (
                <label><input type="checkbox" name="removeLogo" /> Remove my current shop photo</label>
              )}
            </div>
            <div>
              <button type="submit" className="btv-btn">Save my shop</button>
            </div>
          </form>
        </section>
      )}

      <section aria-labelledby="maker-orders-title" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h2 id="maker-orders-title">Incoming reservations &amp; questions ({orders.length})</h2>
        {orders.length === 0 ? (
          <div className="btv-panel">
            <p style={{ margin: 0 }}>No requests have come in yet. When a shopper reserves an item or asks a question, it will appear right here.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 14 }}>
            {orders.map(order => (
              <div key={order.id} className="btv-panel">
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{order.orderNumber} · {order.orderKind.replace('_', ' ')}</strong>
                  <span className="btv-badge">Status: {order.status.replace('_', ' ')}</span>
                </div>
                <p style={{ margin: 0 }}>
                  <strong>{order.productTitle ?? 'Item'}</strong> × {order.quantity}
                  {order.selectedVariant ? ' (' + order.selectedVariant + ')' : ''}
                </p>
                <p className="btv-muted">
                  From {order.buyerName} · <a href={'mailto:' + order.buyerEmail}>{order.buyerEmail}</a>
                  {order.buyerPhone ? ' · ' + order.buyerPhone : ''}
                </p>
                <p className="btv-muted">
                  Pickup: {order.pickupMethod.replace('_', ' ')} · Preference: {order.paymentPreference.replace('_', ' ')}
                </p>
                {BTV_BARTER_ENABLED && order.tradeOfferDetails && (
                  <p style={{ margin: 0 }}><strong>Trade offer:</strong> {order.tradeOfferDetails}</p>
                )}
                {order.buyerNote && <p style={{ margin: 0 }}><strong>Buyer note:</strong> {order.buyerNote}</p>}

                <form action={updateMakerOrderStatusAction} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                  <input type="hidden" name="orderId" value={order.id} />
                  <select name="status" defaultValue={order.status} style={{ minHeight: 44, padding: '8px 12px', borderRadius: 10, background: '#1e0c23', color: '#fcf4f3', border: '1px solid rgba(212,164,150,0.45)' }}>
                    <option value="new">New</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="ready_for_pickup">Ready for pickup</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  <input
                    name="staffNote"
                    defaultValue={order.staffNote ?? ''}
                    placeholder="Private note (pickup time…)"
                    style={{ flex: '1 1 220px', minHeight: 44, padding: '8px 12px', borderRadius: 10, background: '#1e0c23', color: '#fcf4f3', border: '1px solid rgba(212,164,150,0.45)' }}
                  />
                  <button type="submit" className="btv-btn">Save update</button>
                </form>
              </div>
            ))}
          </div>
        )}
      </section>

      <section id="your-listings" aria-labelledby="maker-products-title" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h2 id="maker-products-title">Your listings ({products.length})</h2>
        {products.length > 0 && (
          <div className="btv-grid">
            {products.map(p => (
              <div key={p.id} className="btv-panel">
                {p.photos[0] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.photos[0]} alt={p.title} style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 12 }} />
                )}
                <div className="btv-badges">
                  <span className="btv-badge">{p.status === 'published' ? 'Published' : p.status === 'draft' ? 'Draft, not shown yet' : p.status === 'pending_approval' ? 'Waiting for shop review' : p.status.replace('_', ' ')}</span>
                  <span className="btv-badge">{p.category}</span>
                </div>
                <h3>{p.title}</h3>
                <p className="btv-price" style={{ margin: 0 }}>{p.pricePending ? 'Price pending' : formatPriceCents(p.priceCents)}</p>
                {!p.pricePending && <p className="btv-muted">Online: {p.onlineQty} · In store: {p.instoreQty}</p>}
                {approved && (
                  <form action={updateMakerListingAction} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <input type="hidden" name="productId" value={p.id} />
                    <div className="btv-field">
                      <label htmlFor={'photo-' + p.id}>{p.photos[0] ? 'Change the photo' : 'Add a photo'}</label>
                      <input id={'photo-' + p.id} name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" />
                    </div>
                    <RelatedCompendiumPicker choices={compendiumChoices()} selected={p.relatedCompendiumIds ?? []} />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                      <button type="submit" name="intent" value="related" className="btv-btn btv-btn-secondary">Save related entries</button>
                      {p.status !== 'published' && p.status !== 'archived' && (
                        <button type="submit" name="intent" value="publish" className="btv-btn">Publish</button>
                      )}
                      {p.status === 'published' && (
                        <button type="submit" name="intent" value="unpublish" className="btv-btn btv-btn-secondary">Hide from shoppers</button>
                      )}
                      <button type="submit" name="intent" value="photo" className="btv-btn btv-btn-secondary">Save photo</button>
                      {p.status === 'published' && (
                        <a href={'/beyond-the-veil/p/' + encodeURIComponent(p.slug)} className="btv-btn btv-btn-secondary">View listing</a>
                      )}
                    </div>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}

        {viewer.maker.approvalStatus === 'approved' ? (
          <form action={createMakerProductAction} className="btv-panel" id="add-listing">
            <h3>Add a new listing</h3>
            <p className="btv-muted">Add a photo and the details shoppers will want to know. You can publish it right away, or save it as a draft until it is ready.</p>

            <div className="btv-field">
              <label htmlFor="title">Item title</label>
              <input id="title" name="title" required placeholder="For example: Rosemary & Cedar Botanical Soap" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
              <div className="btv-field">
                <label htmlFor="category">Category</label>
                <input id="category" name="category" defaultValue="Botanical Soap" />
              </div>
              <div className="btv-field">
                <label htmlFor="priceDollars">Price in dollars (optional)</label>
                <input id="priceDollars" name="priceDollars" type="number" step="0.01" min="0" placeholder="8.00" />
              </div>
              <div className="btv-field">
                <label htmlFor="sizeWeight">Size or weight</label>
                <input id="sizeWeight" name="sizeWeight" placeholder="Approx. 3 oz bar" />
              </div>
            </div>

            <div className="btv-field">
              <label htmlFor="photo">Photo of this item</label>
              <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" />
              <span className="btv-muted" style={{ fontSize: '0.9rem' }}>JPG, PNG, WebP, or GIF, up to 10 MB.</span>
            </div>

            <div className="btv-field">
              <label htmlFor="subtitle">Short summary (one line)</label>
              <input id="subtitle" name="subtitle" placeholder="A gentle, small-batch bar with infused rosemary oil." />
            </div>

            <MakerLinkField id="story" name="story" label="Full story" multiline placeholder="Share how you made it and what makes this batch special." />

            <div className="btv-field">
              <label htmlFor="ingredientsMaterials">Ingredients or materials</label>
              <textarea id="ingredientsMaterials" name="ingredientsMaterials" placeholder="Olive oil, coconut oil, shea butter, essential oils…" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
              <div className="btv-field">
                <label htmlFor="onlineQty">Online quantity</label>
                <input id="onlineQty" name="onlineQty" type="number" min={0} defaultValue={4} />
              </div>
              <div className="btv-field">
                <label htmlFor="instoreQty">In-store quantity</label>
                <input id="instoreQty" name="instoreQty" type="number" min={0} defaultValue={0} />
              </div>
              <div className="btv-field">
                <label htmlFor="lowStockThreshold">Low-stock alert at</label>
                <input id="lowStockThreshold" name="lowStockThreshold" type="number" min={0} defaultValue={3} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              <div className="btv-field">
                <label htmlFor="moonTags">Moon / ritual tags (comma-separated)</label>
                <input id="moonTags" name="moonTags" placeholder="New Moon, Full Moon" />
              </div>
              <div className="btv-field">
                <label htmlFor="botanicalTags">Botanical tags (comma-separated)</label>
                <input id="botanicalTags" name="botanicalTags" placeholder="Lavender, Calendula, Cedar" />
              <RelatedCompendiumPicker choices={compendiumChoices()} selected={[]} />
              </div>
            </div>

            <div className="btv-field">
              <label htmlFor="allergenSafetyNotes">Allergen &amp; safety notes</label>
              <input id="allergenSafetyNotes" name="allergenSafetyNotes" placeholder="External use only; contains coconut oil and essential oils." />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
              <label><input type="checkbox" name="pickupMainSt" defaultChecked /> Pickup at 101 Main St</label>
              <label><input type="checkbox" name="pickupMarket" /> Market pickup</label>
              {BTV_BARTER_ENABLED && <label><input type="checkbox" name="acceptsBarterTrade" defaultChecked /> Open to barter / trade</label>}
              <label><input type="checkbox" name="madeToOrder" /> Made to order</label>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button type="submit" name="publishNow" value="on" className="btv-btn">Publish listing</button>
              <button type="submit" name="publishNow" value="off" className="btv-btn btv-btn-secondary">Save as draft</button>
            </div>
          </form>
        ) : (
          <div className="btv-panel">
            <p style={{ margin: 0 }}>Once your maker application is approved by the shop team, you will be able to add listings here.</p>
          </div>
        )}
      </section>
    </>
  )
}
