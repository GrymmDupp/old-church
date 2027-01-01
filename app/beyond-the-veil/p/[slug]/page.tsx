import { BTV_BARTER_ENABLED } from '@/lib/beyond-the-veil/types'
import type { Metadata } from 'next'
import { btvSocialMetadata } from '@/lib/beyond-the-veil/metadata'
import { notFound, permanentRedirect } from 'next/navigation'
import { btvPhotoSrcSet } from '@/lib/beyond-the-veil/photo-src'
import { getBtvViewerContext, getMergedProductSlug, getPublicProductBySlug } from '@/lib/data/beyond-the-veil'
import { BTV_STORE_INFO, productPriceLabel, stockSummary } from '@/lib/beyond-the-veil/types'
import ProductOrderForm from '@/components/beyond-the-veil/ProductOrderForm'
import ProductDescription from '@/components/beyond-the-veil/ProductDescription'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const data = await getPublicProductBySlug(params.slug)
  if (!data) return { title: 'Item not found · Beyond the Veil' }
  const title = data.product.title + ' · Beyond the Veil'
  const description = data.product.subtitle ?? data.product.story ?? 'Handcrafted item at Beyond the Veil in Horton, Michigan.'
  return {
    title,
    description,
    ...btvSocialMetadata(title, description, '/beyond-the-veil/p/' + encodeURIComponent(params.slug)),
  }
}

export default async function ProductDetailPage({ params }: { params: { slug: string } }) {
  const [data, viewer] = await Promise.all([getPublicProductBySlug(params.slug), getBtvViewerContext()])
  if (!data) {
    const mergedSlug = await getMergedProductSlug(params.slug)
    if (mergedSlug) permanentRedirect('/beyond-the-veil/p/' + encodeURIComponent(mergedSlug))
    notFound()
  }
  const { product, maker } = data
  const stock = stockSummary(product)

  return (
    <>
      <p className="btv-muted" style={{ margin: 0 }}>
        <a href="/beyond-the-veil">Beyond the Veil</a>
        {maker ? (
          <>
            {' / '}
            <a href={'/beyond-the-veil/makers/' + encodeURIComponent(maker.slug)}>{maker.studioName}</a>
          </>
        ) : null}
        {' / '}
        {product.title}
      </p>

      <div className="btv-product-layout">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="btv-card">
            <div className="btv-photo-frame" style={{ aspectRatio: '4 / 3' }}>
              {product.photos.length > 0 ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={product.photos[0]} srcSet={btvPhotoSrcSet(product.photos[0])} sizes={btvPhotoSrcSet(product.photos[0]) ? '(max-width: 800px) 94vw, 560px' : undefined} alt={product.title} />
              ) : (
                <div className="btv-photo-placeholder">
                  <span className="btv-photo-placeholder-title">Photo coming soon</span>
                  <span className="btv-photo-placeholder-sub">
                    Original maker photos will be uploaded here once confirmed.
                  </span>
                </div>
              )}
            </div>
            {product.photos.length > 1 && (
              <div style={{ display: 'flex', gap: 10, padding: 14, flexWrap: 'wrap' }}>
                {product.photos.slice(1).map((src, idx) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={idx}
                    src={src}
                    alt={product.title + ' photo ' + (idx + 2)}
                    style={{ width: 88, height: 66, objectFit: 'cover', borderRadius: 10, border: '1px solid rgba(212, 164, 150, 0.35)' }}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="btv-panel">
            <div className="btv-badges">
              <span className="btv-badge">{product.category}</span>
              {maker?.isPurpleDoorArtisan && <span className="btv-badge btv-badge-artisan">Purple Door Artisan</span>}
              {stock.tone === 'low' && <span className="btv-badge btv-badge-low">{stock.label}</span>}
              {product.madeToOrder && <span className="btv-badge">Made to order</span>}
              {product.giftWrapAvailable && <span className="btv-badge">Gift wrapping available</span>}
            </div>

            <h1 style={{ fontSize: 'clamp(1.9rem, 4vw, 2.5rem)' }}>{product.title}</h1>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 12 }}>
              <span className="btv-price" style={{ fontSize: '1.5rem' }}>{productPriceLabel(product)}</span>
              {!product.pricePending && product.priceNote && <span className="btv-muted">{product.priceNote}</span>}
            </div>
            {product.pricePending && (
              <div>
                <p className="btv-muted">We&apos;ll share the price soon. Stop by the shop, or send us a note and we&apos;ll confirm the price with you.</p>
                <a href="#ask-about-piece" className="btv-btn">Ask about this piece</a>
              </div>
            )}

            {!maker && product.ownershipType === 'shop_owned' && (
              <p className="btv-muted">From <strong>Beyond the Veil</strong>.</p>
            )}

            {maker && (
              <p className="btv-muted">
                Crafted by{' '}
                <a href={'/beyond-the-veil/makers/' + encodeURIComponent(maker.slug)}>
                  <strong>{maker.studioName}</strong> ({maker.displayName})
                </a>{' '}
                in {maker.town}.
              </p>
            )}

            {product.story && <ProductDescription text={product.story} />}

            <dl style={{ margin: 0, display: 'grid', gap: 10, borderTop: '1px solid rgba(212, 164, 150, 0.3)', paddingTop: 14 }}>
              <div>
                <dt style={{ color: '#d4a496', fontWeight: 600 }}>Availability</dt>
                <dd style={{ margin: '2px 0 0' }}>
                  {product.pricePending ? stock.label : `${stock.label} (${product.onlineQty} online · ${product.instoreQty} in store at 101 Main St)`}
                </dd>
              </div>
              {product.sizeWeight && (
                <div>
                  <dt style={{ color: '#d4a496', fontWeight: 600 }}>Size &amp; weight</dt>
                  <dd style={{ margin: '2px 0 0' }}>{product.sizeWeight}</dd>
                </div>
              )}
              {product.ingredientsMaterials && (
                <div>
                  <dt style={{ color: '#d4a496', fontWeight: 600 }}>Ingredients &amp; materials</dt>
                  <dd style={{ margin: '2px 0 0' }}>{product.ingredientsMaterials}</dd>
                </div>
              )}
              <div>
                <dt style={{ color: '#d4a496', fontWeight: 600 }}>Pickup</dt>
                <dd style={{ margin: '2px 0 0' }}>
                  {product.pickupMainSt ? 'Pickup at ' + BTV_STORE_INFO.address + ' (' + BTV_STORE_INFO.hours + '). ' : ''}
                  {product.pickupMarket ? 'Market pickup available at scheduled craft fairs. ' : ''}
                  {product.pricePending ? 'Pick up at the shop.' : 'Reserve online and pick up at the shop.'}{' '}
                  {BTV_BARTER_ENABLED && product.acceptsBarterTrade ? 'Barter and trade offers welcome.' : ''}
                </dd>
              </div>
              {product.allergenSafetyNotes && (
                <div>
                  <dt style={{ color: '#d4a496', fontWeight: 600 }}>Allergen &amp; safety notes</dt>
                  <dd style={{ margin: '2px 0 0' }}>{product.allergenSafetyNotes}</dd>
                </div>
              )}
            </dl>

            {(product.moonTags.length > 0 || product.botanicalTags.length > 0) && (
              <div className="btv-badges">
                {product.moonTags.map(t => (
                  <span key={'m-' + t} className="btv-badge">Moon / Ritual: {t}</span>
                ))}
                {product.botanicalTags.map(t => (
                  <span key={'b-' + t} className="btv-badge">Botanical: {t}</span>
                ))}
              </div>
            )}

            {product.attributionNote && (
              <p className="btv-muted" style={{ fontSize: '0.88rem', borderTop: '1px solid rgba(212, 164, 150, 0.25)', paddingTop: 12 }}>
                {product.attributionNote}
              </p>
            )}
          </div>
        </div>

        <ProductOrderForm
          pricePending={Boolean(product.pricePending)}
          productId={product.id}
          productTitle={product.title}
          variants={product.variants}
          acceptsBarterTrade={product.acceptsBarterTrade}
          pickupMainSt={product.pickupMainSt}
          pickupMarket={product.pickupMarket}
          defaultName={viewer.displayName}
          defaultEmail={viewer.email}
        />
      </div>
    </>
  )
}
