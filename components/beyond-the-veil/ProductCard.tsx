import { BTV_BARTER_ENABLED } from '@/lib/beyond-the-veil/types'
import { productPriceLabel, stockSummary, type BtvProduct } from '@/lib/beyond-the-veil/types'
import { btvPhotoSrcSet, BTV_CARD_SIZES } from '@/lib/beyond-the-veil/photo-src'

export default function ProductCard({ product, showMaker = true }: { product: BtvProduct; showMaker?: boolean }) {
  const photo = product.photos[0] ?? null
  const stock = stockSummary(product)

  return (
    <a href={'/beyond-the-veil/p/' + encodeURIComponent(product.slug)} className="btv-card">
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
        <div className="btv-badges">
          <span className="btv-badge">{product.category}</span>
          {stock.tone === 'low' && <span className="btv-badge btv-badge-low">{stock.label}</span>}
          {product.madeToOrder && <span className="btv-badge">Made to order</span>}
        </div>

        <h3>{product.title}</h3>

        {showMaker && product.maker && (
          <p className="btv-muted">
            By {product.maker.studioName} · {product.maker.town}
            {product.maker.isPurpleDoorArtisan ? ' · Purple Door Artisan' : ''}
          </p>
        )}
        {showMaker && !product.maker && product.ownershipType === 'shop_owned' && (
          <p className="btv-muted">By Beyond the Veil</p>
        )}

        {product.subtitle && <p className="btv-muted">{product.subtitle}</p>}

        <div style={{ marginTop: 'auto', paddingTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="btv-price">{productPriceLabel(product)}</span>
          <span className="btv-muted" style={{ fontSize: '0.88rem' }}>
            {product.pricePending ? 'Ask about this piece' : BTV_BARTER_ENABLED && product.acceptsBarterTrade ? 'Reserve · Cash or Trade' : 'Reserve in store'}
          </span>
        </div>
      </div>
    </a>
  )
}
