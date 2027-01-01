import { BTV_BARTER_ENABLED } from '@/lib/beyond-the-veil/types'
import type { Metadata } from 'next'
import { btvSocialMetadata } from '@/lib/beyond-the-veil/metadata'
import { notFound, permanentRedirect } from 'next/navigation'
import { btvPhotoSrcSet, hasRealPhoto } from '@/lib/beyond-the-veil/photo-src'
import { getBtvViewerContext, getMergedProductSlug, getPublicProductBySlug } from '@/lib/data/beyond-the-veil'
import { BTV_STORE_INFO, productPriceLabel, stockSummary } from '@/lib/beyond-the-veil/types'
import ProductOrderForm from '@/components/beyond-the-veil/ProductOrderForm'
import ProductDescription from '@/components/beyond-the-veil/ProductDescription'
import ProductGallery from '@/components/beyond-the-veil/ProductGallery'
import { SceneProductButton } from '@/components/beyond-the-veil/SceneEntries'
import { showSceneEntries } from '@/lib/data/btv-scenes'
import WishlistButton from '@/components/beyond-the-veil/WishlistButton'
import ProductCard from '@/components/beyond-the-veil/ProductCard'
import ListingBadges, { isConsultFirst } from '@/components/beyond-the-veil/ListingBadges'
import { getPublicShopCatalog } from '@/lib/data/beyond-the-veil'
import { intentionsWithProducts, productMatchesIntention } from '@/lib/beyond-the-veil/shop-intentions'
import { getWishlistProductIds } from '@/lib/data/btv-wishlist'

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
  const { product, maker, shop } = data
  const sceneButton = hasRealPhoto(product) && await showSceneEntries()
  const stock = stockSummary(product)
  const [catalog, savedIds] = await Promise.all([getPublicShopCatalog(), getWishlistProductIds()])
  const saved = savedIds.includes(product.id)
  const intentionKeys = intentionsWithProducts(catalog.products).map(t => t.key)
  const mine = new Set(product.relatedCompendiumIds ?? [])
  const pairs = catalog.products
    .filter(p => p.id !== product.id && hasRealPhoto(p))
    .map(p => {
      const shared = (p.relatedCompendiumIds ?? []).filter(id => mine.has(id)).length
      const intention = intentionKeys.some(k => productMatchesIntention(product, k) && productMatchesIntention(p, k))
      return { p, score: shared * 2 + (intention ? 1 : 0) }
    })
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score || b.p.createdAt.localeCompare(a.p.createdAt))
    .slice(0, 6)
    .map(x => x.p)

  const makerPhoto = maker
    ? catalog.products.find(p => p.makerId === maker.id && p.photos.length > 0)?.photos[0] ?? null
    : '/beyond-the-veil/logo-ivory.png'
  const makerStory = maker
    ? (maker.bio || '').split(/(?<=\.)\s+/)[0]
    : (shop?.description || 'Handmade treasures from Beyond the Veil in Horton, Michigan.')
  const makerHref = maker
    ? '/beyond-the-veil/makers/' + encodeURIComponent(maker.slug)
    : '/beyond-the-veil?artist=beyond-the-veil#btv-catalog-title'
  const makerLabel = maker ? maker.studioName : 'Beyond the Veil'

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
        {sceneButton ? (
        <div className="btv-scene-gallery">
          <ProductGallery photos={product.photos} title={product.title} />
          <SceneProductButton slug={product.slug} photos={product.photos} />
        </div>
      ) : (
        <ProductGallery photos={product.photos} title={product.title} />
      )}

        <div className="btv-panel">
            <div className="btv-badges">
              <span className="btv-badge">{product.category}</span>
              {maker?.isPurpleDoorArtisan && <span className="btv-badge btv-badge-artisan">Purple Door Artisan</span>}
              {stock.tone === 'low' && <span className="btv-badge btv-badge-low">{stock.label}</span>}
              {product.madeToOrder && <span className="btv-badge">Made to order</span>}
              {product.giftWrapAvailable && <span className="btv-badge">Gift wrapping available</span>}
            </div>
            <ListingBadges product={product} />

            <h1 style={{ fontSize: 'clamp(1.9rem, 4vw, 2.5rem)' }}>{product.title}</h1>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 12 }}>
              <span className="btv-price" style={{ fontSize: '1.5rem' }}>{productPriceLabel(product)}</span>
              {!product.pricePending && product.priceNote && <span className="btv-muted">{product.priceNote}</span>}
            </div>
            {product.pricePending && (
              <p className="btv-muted">We&apos;ll share the price soon. Stop by the shop, or send us a note and we&apos;ll confirm the price with you.</p>
            )}

            <div id="ask-about-piece" className="btv-buy-early">
              <ProductOrderForm
                pricePending={Boolean(product.pricePending) || isConsultFirst(product)}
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

            <WishlistButton
              productId={product.id}
              saved={saved}
              signedIn={viewer.signedIn}
              returnTo={'/beyond-the-veil/p/' + encodeURIComponent(product.slug)}
            />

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


            <section className="btv-maker-card" aria-labelledby="btv-maker-card-title">
              {makerPhoto && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={makerPhoto} alt="" />
              )}
              <div>
                <h2 id="btv-maker-card-title">{makerLabel}</h2>
                {makerStory && !/maryann/i.test(makerStory) && <p className="btv-muted">{makerStory}</p>}
                <a href={makerHref}>More from this maker</a>
              </div>
            </section>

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

      {pairs.length > 0 && (
        <section className="btv-pairs" aria-labelledby="btv-pairs-title">
          <h2 id="btv-pairs-title">Pairs well with</h2>
          <div className="btv-season-row">
            {pairs.map(item => (
              <div key={item.id} className="btv-season-card">
                <ProductCard product={item} masonry />
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
