import type { Metadata } from 'next'
import { btvSocialMetadata } from '@/lib/beyond-the-veil/metadata'
import { getBtvViewerContext, getMakerDashboardData } from '@/lib/data/beyond-the-veil'
import { formatPriceCents } from '@/lib/beyond-the-veil/types'
import { createMakerProductAction, updateMakerOrderStatusAction } from '../actions'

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
        <h1>Maker Studio</h1>
        <p style={{ margin: 0 }}>You do not have a maker storefront yet. Apply whenever you are ready.</p>
        <div>
          <a href="/beyond-the-veil/apply" className="btv-btn">Become a maker</a>
        </div>
      </section>
    )
  }

  const { products, orders } = await getMakerDashboardData(viewer.maker.id)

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
        <h1>{viewer.maker.studioName} — Maker Studio</h1>
        <p className="btv-hero-lead">
          Add new listings for shop review, track your online and in-store stock, and respond to reservations, questions, and trade offers.
        </p>
        {viewer.maker.approvalStatus === 'approved' && (
          <div>
            <a href={'/beyond-the-veil/makers/' + encodeURIComponent(viewer.maker.slug)} className="btv-btn btv-btn-secondary">
              View public storefront
            </a>
          </div>
        )}
      </section>

      <section aria-labelledby="maker-orders-title" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h2 id="maker-orders-title">Incoming reservations, questions &amp; trade offers ({orders.length})</h2>
        {orders.length === 0 ? (
          <div className="btv-panel">
            <p style={{ margin: 0 }}>No requests have come in yet. When a shopper reserves an item or offers a trade, it will appear right here.</p>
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
                {order.tradeOfferDetails && (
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
                    placeholder="Private note (pickup time, trade agreed…)"
                    style={{ flex: '1 1 220px', minHeight: 44, padding: '8px 12px', borderRadius: 10, background: '#1e0c23', color: '#fcf4f3', border: '1px solid rgba(212,164,150,0.45)' }}
                  />
                  <button type="submit" className="btv-btn">Save update</button>
                </form>
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="maker-products-title" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h2 id="maker-products-title">Your listings ({products.length})</h2>
        {products.length > 0 && (
          <div className="btv-grid">
            {products.map(p => (
              <div key={p.id} className="btv-panel">
                <div className="btv-badges">
                  <span className="btv-badge">{p.status.replace('_', ' ')}</span>
                  <span className="btv-badge">{p.category}</span>
                </div>
                <h3>{p.title}</h3>
                <p className="btv-price" style={{ margin: 0 }}>{formatPriceCents(p.priceCents)}</p>
                <p className="btv-muted">Online: {p.onlineQty} · In store: {p.instoreQty}</p>
              </div>
            ))}
          </div>
        )}

        {viewer.maker.approvalStatus === 'approved' ? (
          <form action={createMakerProductAction} className="btv-panel">
            <h3>Add a new listing</h3>
            <p className="btv-muted">New listings are reviewed by the Beyond the Veil shop team before they appear publicly.</p>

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
              <label htmlFor="subtitle">Short summary (one line)</label>
              <input id="subtitle" name="subtitle" placeholder="A gentle, small-batch bar with infused rosemary oil." />
            </div>

            <div className="btv-field">
              <label htmlFor="story">Full story</label>
              <textarea id="story" name="story" placeholder="Share how you made it and what makes this batch special." />
            </div>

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
              </div>
            </div>

            <div className="btv-field">
              <label htmlFor="allergenSafetyNotes">Allergen &amp; safety notes</label>
              <input id="allergenSafetyNotes" name="allergenSafetyNotes" placeholder="External use only; contains coconut oil and essential oils." />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
              <label><input type="checkbox" name="pickupMainSt" defaultChecked /> Pickup at 101 Main St</label>
              <label><input type="checkbox" name="pickupMarket" /> Market pickup</label>
              <label><input type="checkbox" name="acceptsBarterTrade" defaultChecked /> Open to barter / trade</label>
              <label><input type="checkbox" name="madeToOrder" /> Made to order</label>
              <label><input type="checkbox" name="submitForApproval" defaultChecked /> Submit for shop approval</label>
            </div>

            <button type="submit" className="btv-btn">Save listing</button>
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
