import { BTV_BARTER_ENABLED } from '@/lib/beyond-the-veil/types'
import { productPriceLabel, stockSummary, type BtvProduct } from '@/lib/beyond-the-veil/types'
import { btvPhotoSrcSet, BTV_CARD_SIZES } from '@/lib/beyond-the-veil/photo-src'
import ListingBadges from '@/components/beyond-the-veil/ListingBadges'

export default function ProductCard({
  product,
  showMaker = true,
  masonry = false,
}: {
  product: BtvProduct
  showMaker?: boolean
  masonry?: boolean
}) {
  const photo = product.photos[0] ?? null
  const stock = stockSummary(product)
  const artisan = Boolean(product.maker?.isPurpleDoorArtisan)

  return (
    <a href={'/beyond-the-veil/p/' + encodeURIComponent(product.slug)} className={'btv-card' + (masonry ? ' btv-card-masonry' : '')}>
      <div className="btv-photo-frame">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} srcSet={btvPhotoSrcSet(photo)} sizes={btvPhotoSrcSet(photo) ? BTV_CARD_SIZES : undefined} alt={product.title} loading="lazy" />
        ) : (
          <div className="btv-photo-placeholder" aria-label="Photo coming soon">
            <span className="btv-photo-placeholder-title">Photo coming soon</span>
            <span className="btv-photo-placeholder-sub">{product.category}</span>
          </div>
        )}
      </div>

      <div className="btv-card-body">
        {!masonry && (
          <div className="btv-badges">
            <span className="btv-badge">{product.category}</span>
            {stock.tone === 'low' && <span className="btv-badge btv-badge-low">{stock.label}</span>}
            {product.madeToOrder && <span className="btv-badge">Made to order</span>}
          </div>
        )}

        <ListingBadges product={product} />

        <h3>{product.title}</h3>

        {showMaker && product.maker && (
          <p className="btv-muted">
            By {product.maker.studioName}{masonry ? '' : ' · ' + product.maker.town}
          </p>
        )}
        {showMaker && !product.maker && product.ownershipType === 'shop_owned' && (
          <p className="btv-muted">By Beyond the Veil</p>
        )}

        {!masonry && product.subtitle && <p className="btv-muted">{product.subtitle}</p>}

        {artisan && <span className="btv-badge btv-badge-artisan btv-artisan-small">Artisan Guild</span>}

        <div style={{ marginTop: 'auto', paddingTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="btv-price">{productPriceLabel(product)}</span>
          {!masonry && (
            <span className="btv-muted" style={{ fontSize: '0.88rem' }}>
              {product.pricePending ? 'Ask about this piece' : BTV_BARTER_ENABLED && product.acceptsBarterTrade ? 'Reserve · Cash or Trade' : 'Reserve in store'}
            </span>
          )}
        </div>
      </div>
    </a>
  )
}
