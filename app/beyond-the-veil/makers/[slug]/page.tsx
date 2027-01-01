import { BTV_BARTER_ENABLED } from '@/lib/beyond-the-veil/types'
import type { Metadata } from 'next'
import { btvSocialMetadata } from '@/lib/beyond-the-veil/metadata'
import { notFound } from 'next/navigation'
import { getPublicMakerBySlug, getPublicMakerPastWork } from '@/lib/data/beyond-the-veil'
import ProductCard from '@/components/beyond-the-veil/ProductCard'
import { photosFirst } from '@/lib/beyond-the-veil/photo-src'
import PastWork from '@/components/beyond-the-veil/PastWork'
import { normalizeMakerLink, publicMakerLinks } from '@/lib/beyond-the-veil/maker-links'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const data = await getPublicMakerBySlug(params.slug)
  if (!data) return { title: 'Maker not found · Beyond the Veil' }
  const title = data.maker.studioName + ' by ' + data.maker.displayName + ' · Beyond the Veil'
  const description =
    data.maker.bio ??
    'Browse handcrafted goods from ' + data.maker.studioName + ' (' + data.maker.town + ') at Beyond the Veil.'
  return {
    title,
    description,
    ...btvSocialMetadata(title, description, '/beyond-the-veil/makers/' + encodeURIComponent(params.slug)),
  }
}

export default async function MakerStorefrontPage({ params }: { params: { slug: string } }) {
  const data = await getPublicMakerBySlug(params.slug)
  if (!data) notFound()
  const { maker, shop } = data
  const products = photosFirst(data.products)
  const pastWork = await getPublicMakerPastWork(maker.id)
  const visibleLinks = Object.entries(publicMakerLinks(maker.externalLinks))
    .filter(([key]) => ['facebook', 'website', 'instagram', 'tiktok'].includes(key))
    .flatMap(([key, value]) => {
      const href = normalizeMakerLink(value)
      return href ? [[key, href] as const] : []
    })

  return (
    <>
      <p className="btv-muted" style={{ margin: 0 }}>
        <a href="/beyond-the-veil">Beyond the Veil</a> / Makers / {maker.studioName}
      </p>

      <section className="btv-hero" aria-labelledby="maker-title">
        <div className="btv-badges">
          {maker.isPurpleDoorArtisan && (
            <span className="btv-badge btv-badge-artisan">Purple Door Artisan</span>
          )}
          <span className="btv-badge">{maker.town}</span>
          {BTV_BARTER_ENABLED && <span className="btv-badge btv-badge-trade">Cash, barter &amp; trade welcome</span>}
        </div>

        {shop?.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shop.logoUrl}
            alt={maker.studioName + ' shop photo'}
            style={{ width: 140, height: 140, objectFit: 'cover', borderRadius: 20, border: '1px solid rgba(212,164,150,0.45)' }}
          />
        )}
        <h1 id="maker-title">{shop?.name ?? maker.studioName}</h1>
        <p className="btv-muted" style={{ color: '#d4a496', fontSize: '1.1rem' }}>
          Handcrafted by {maker.displayName} · {maker.town}
        </p>

        {(shop?.description || maker.bio) && <p className="btv-hero-lead">{shop?.description || maker.bio}</p>}

        {maker.craftLanes.length > 0 && (
          <div className="btv-badges">
            {maker.craftLanes.map(lane => (
              <span key={lane} className="btv-badge">{lane}</span>
            ))}
          </div>
        )}

        {maker.marketsSchedule && (
          <p className="btv-muted">
            <strong style={{ color: '#d4a496' }}>Where to find {maker.displayName}:</strong> {maker.marketsSchedule}
          </p>
        )}

        {visibleLinks.length > 0 && (
          <div className="btv-filters">
            {visibleLinks.map(([key, href]) => (
              <a key={key} href={href} target="_blank" rel="noreferrer" className="btv-filter-pill">
                {key === 'facebook' ? 'Follow on Facebook' : key === 'instagram' ? 'Follow on Instagram' : key === 'tiktok' ? 'Follow on TikTok' : 'Visit website'}
              </a>
            ))}
          </div>
        )}

        {maker.attributionNote && (
          <p className="btv-muted" style={{ fontSize: '0.9rem' }}>
            {maker.attributionNote}
          </p>
        )}
      </section>

      <section aria-labelledby="maker-items-title" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 }}>
          <h2 id="maker-items-title">Shop {maker.studioName}</h2>
          <span className="btv-muted">
            {products.length} {products.length === 1 ? 'listing' : 'listings'}
          </span>
        </div>

        {products.length === 0 ? (
          <div className="btv-panel">
            <p style={{ margin: 0 }}>New items are being prepared for this storefront. Please check back soon.</p>
          </div>
        ) : (
          <div className="btv-grid">
            {products.map(product => (
              <ProductCard key={product.id} product={product} showMaker={false} />
            ))}
          </div>
        )}
      </section>

      <PastWork pieces={photosFirst(pastWork)} />
    </>
  )
}
