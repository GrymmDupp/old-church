import { BTV_BARTER_ENABLED, BTV_SCENES_PUBLIC } from '@/lib/beyond-the-veil/types'
import type { Metadata } from 'next'
import { btvSocialMetadata } from '@/lib/beyond-the-veil/metadata'
import { getBtvViewerContext, getPublicShopCatalog } from '@/lib/data/beyond-the-veil'
import { BTV_STORE_INFO } from '@/lib/beyond-the-veil/types'
import ProductCard from '@/components/beyond-the-veil/ProductCard'
import { hasRealPhoto, photosFirst } from '@/lib/beyond-the-veil/photo-src'
import MasonryFeed from '@/components/beyond-the-veil/MasonryFeed'
import ShopFilters from '@/components/beyond-the-veil/ShopFilters'
import { buildSeasonalShelf } from '@/lib/beyond-the-veil/seasonal'
import { intentionTitle, intentionsWithProducts, productMatchesIntention } from '@/lib/beyond-the-veil/shop-intentions'
import '@/components/community/intentions.css'
import { getBtvDisplaySettings } from '@/lib/beyond-the-veil/shop-settings'
import { SceneEntryCard } from '@/components/beyond-the-veil/SceneEntries'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Beyond the Veil · Local Makers & Bespoke Boutique in Horton, Michigan',
  description:
    'Explore handcrafted soaps, fine art prints, and local artisan goods at Beyond the Veil, 101 Main St, Horton, Michigan. Reserve online and pick up at the shop.',
  ...btvSocialMetadata(
    'Beyond the Veil · Local Makers & Bespoke Boutique in Horton, Michigan',
    BTV_STORE_INFO.tagline,
    '/beyond-the-veil',
  ),
}

function makerName(p: { maker?: { studioName: string } | null; ownershipType: string }) {
  if (p.maker?.studioName) return p.maker.studioName
  return 'Beyond the Veil'
}

export default async function BeyondTheVeilHome({
  searchParams,
}: {
  searchParams?: { category?: string; q?: string; trade?: string; artist?: string; sort?: string; gather?: string; intention?: string }
}) {
  const [{ anchorShop, makers, products }, viewer, display] = await Promise.all([
    getPublicShopCatalog(),
    getBtvViewerContext(),
    getBtvDisplaySettings(),
  ])

  const selectedCategory = searchParams?.category?.trim() ?? ''
  const query = searchParams?.q?.trim().toLowerCase() ?? ''
  const tradeOnly = BTV_BARTER_ENABLED && searchParams?.trade === '1'
  const artistSlug = searchParams?.artist?.trim() ?? ''
  const intentionKey = searchParams?.intention?.trim() ?? ''
  const sortRaw = searchParams?.sort?.trim() ?? ''
  const gatherRaw = searchParams?.gather ?? ''
  const gatherIds = gatherRaw.split(',').map(s => s.trim()).filter(Boolean).slice(0, 40)
  const sort = ['newest', 'price-asc', 'price-desc', 'az', 'maker'].includes(sortRaw) ? sortRaw : 'newest'
  const selectedArtist = artistSlug ? makers.find(m => m.slug === artistSlug) ?? null : null
  const houseSelected = artistSlug === 'beyond-the-veil'

  const categories = Array.from(new Set(products.map(p => p.category))).sort()
  const artists = makers
    .filter(m => products.some(p => p.makerId === m.id))
    .sort((a, b) => a.studioName.localeCompare(b.studioName))
  const intentionTiles = intentionsWithProducts(products)

  const words = query.split(/\s+/).filter(Boolean)
  const filtered = products.filter(p => {
    if (gatherIds.length && !gatherIds.includes(p.id)) return false
    if (gatherIds.length && p.pricePending) return false
    if (gatherIds.length && !(p.onlineQty > 0 || p.instoreQty > 0 || p.madeToOrder)) return false
    if (selectedCategory && p.category !== selectedCategory) return false
    if (tradeOnly && !p.acceptsBarterTrade) return false
    if (houseSelected && p.makerId) return false
    if (selectedArtist && p.makerId !== selectedArtist.id) return false
    if (intentionKey && !productMatchesIntention(p, intentionKey)) return false
    if (words.length > 0) {
      const hay = [
        p.title,
        p.subtitle ?? '',
        p.story ?? '',
        p.category,
        p.ingredientsMaterials ?? '',
        p.sizeWeight ?? '',
        p.maker?.studioName ?? '',
        p.maker?.displayName ?? '',
        p.shop?.name ?? '',
        ...p.botanicalTags,
        ...p.moonTags,
        ...p.variants.map(v => v.name ?? ''),
      ]
        .join(' ')
        .toLowerCase()
      if (!words.every(w => hay.includes(w))) return false
    }
    return true
  })

  const priceOf = (p: (typeof products)[number]) => (p.pricePending || p.priceCents === null ? null : p.priceCents)
  filtered.sort((a, b) => {
    if (sort === 'az') return a.title.localeCompare(b.title)
    if (sort === 'maker') return makerName(a).localeCompare(makerName(b)) || a.title.localeCompare(b.title)
    if (sort === 'price-asc' || sort === 'price-desc') {
      const pa = priceOf(a)
      const pb = priceOf(b)
      if (pa === null && pb === null) return a.title.localeCompare(b.title)
      if (pa === null) return 1
      if (pb === null) return -1
      return sort === 'price-asc' ? pa - pb : pb - pa
    }
    return b.createdAt.localeCompare(a.createdAt)
  })

  filtered.splice(0, filtered.length, ...photosFirst(filtered))

  const hasFilters = Boolean(selectedCategory || query || tradeOnly || selectedArtist || houseSelected || intentionKey || sort !== 'newest' || gatherIds.length)
  const seasonal = buildSeasonalShelf(products)

  const spotlight: {
    key: string
    name: string
    story: string
    image: string
    href: string
  }[] = []

  spotlight.push({
    key: 'house',
    name: 'Beyond the Veil',
    story: anchorShop?.tagline || 'An old-world shoppe of handmade treasures at 101 Main St.',
    image: '/beyond-the-veil/logo-ivory.png',
    href: '/beyond-the-veil?artist=beyond-the-veil#btv-catalog-title',
  })

  for (const maker of makers) {
    const theirs = products.filter(p => p.makerId === maker.id)
    if (!theirs.length) continue
    if (/temporary/i.test(maker.studioName) || /temporary/i.test(maker.displayName)) continue
    const maryann = /maryann/i.test(maker.displayName) || /maryann/i.test(maker.studioName)
    const shopLogo = theirs.find(p => p.shop?.logoUrl)?.shop?.logoUrl ?? null
    const photographed = theirs.find(hasRealPhoto)
    if (!photographed) continue
    const productPhoto = photographed.photos.find(photo => photo.trim().length > 0) ?? null
    const image = maryann ? null : (shopLogo || productPhoto)
    if (!image) continue
    const story = maryann
      ? 'Handmade work from ' + maker.studioName + '.'
      : ((maker.bio || '').split(/(?<=\.)\s+/)[0] || 'Handmade work from ' + maker.studioName + '.')
    spotlight.push({
      key: maker.id,
      name: maker.studioName,
      story,
      image,
      href: '/beyond-the-veil/makers/' + encodeURIComponent(maker.slug),
    })
  }

  const day = Math.floor(Date.now() / 86400000)
  const featuredMaker = spotlight.length ? spotlight[day % spotlight.length] : null

  return (
    <>
      {BTV_SCENES_PUBLIC && <SceneEntryCard />}
      {!hasFilters && display.seasonalShelfEnabled && (
        <section className="btv-season" aria-labelledby="btv-season-title">
          <p className="btv-season-kicker">Seasonal shelf</p>
          <h1 id="btv-season-title">{seasonal.title}</h1>
          <p className="btv-season-line">{seasonal.line}</p>
          {products.some(p => p.pricePending) && (
            <p className="btv-prototype-note" role="note">
              {display.bannerLine}
            </p>
          )}
          <div className="btv-season-row">
            {seasonal.products.map(product => (
              <div key={product.id} className="btv-season-card">
                <ProductCard product={product} masonry />
              </div>
            ))}
          </div>
        </section>
      )}

      {!hasFilters && featuredMaker && (
        <section className="btv-spotlight" aria-labelledby="btv-spotlight-title">
          <p className="btv-season-kicker">Maker spotlight</p>
          <div className="btv-spotlight-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={featuredMaker.image} alt={featuredMaker.name} />
            <div>
              <h2 id="btv-spotlight-title">{featuredMaker.name}</h2>
              <p>{featuredMaker.story}</p>
              <a href={featuredMaker.href} className="btv-btn">Visit their shelf</a>
            </div>
          </div>
        </section>
      )}

      {!hasFilters && intentionTiles.length > 0 && (
        <section className="btv-intentions intentions-page" aria-labelledby="btv-intentions-title">
          <h2 id="btv-intentions-title">Shop by intention</h2>
          <p className="btv-muted">Choose an intention to see the pieces that belong with it.</p>
          <div className="btv-intention-row">
            {intentionTiles.map(tile => (
              <a
                key={tile.key}
                className="intentions-tile"
                href={'/beyond-the-veil?intention=' + encodeURIComponent(tile.key) + '#btv-catalog-title'}
              >
                <div className="intentions-tile-art">
                  <div className="intentions-tile-frame">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={tile.image} alt="" />
                  </div>
                </div>
                <span>{tile.title}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="btv-catalog-title" className="btv-shelves">
        <div className="btv-shelves-head">
          <h2 id="btv-catalog-title">Browse the shelves</h2>
          <span className="btv-muted">
            Showing {filtered.length} of {products.length} published {products.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        <ShopFilters
          q={searchParams?.q?.trim() ?? ''}
          category={selectedCategory}
          artist={houseSelected ? 'beyond-the-veil' : selectedArtist?.slug ?? ''}
          intention={intentionKey}
          sort={sort}
          gather={gatherRaw}
          trade={tradeOnly ? '1' : ''}
          categories={categories}
          makers={[
            { slug: 'beyond-the-veil', label: 'Beyond the Veil' },
            ...artists.map(m => ({ slug: m.slug, label: m.studioName })),
          ]}
          intentions={intentionTiles.map(t => ({ key: t.key, title: t.title }))}
        />

        {(selectedArtist || houseSelected || intentionKey) && (
          <p className="btv-artist-note">
            {houseSelected && <>Showing pieces from <strong>Beyond the Veil</strong>. </>}
            {selectedArtist && (
              <>
                Showing work by <strong>{selectedArtist.studioName}</strong>.{' '}
                <a href={'/beyond-the-veil/makers/' + encodeURIComponent(selectedArtist.slug)}>Visit {selectedArtist.studioName}&apos;s storefront</a>{' '}
              </>
            )}
            {intentionKey && intentionTitle(intentionKey) && <>Showing pieces for <strong>{intentionTitle(intentionKey)}</strong>.</>}
          </p>
        )}

        {filtered.length === 0 ? (
          <div className="btv-panel">
            <p style={{ margin: 0 }}>No items matched your search right now. Try clearing your filters to see everything on the shelves.</p>
          </div>
        ) : (
          <MasonryFeed products={filtered} />
        )}
      </section>

      <section id="makers" aria-labelledby="btv-makers-title" className="btv-makers">
        <h2 id="btv-makers-title">Meet our makers</h2>
        <p className="btv-muted">
          Anyone can apply to open a storefront here. Makers who belong to the Artisan Guild carry the Purple Door Artisan badge.
        </p>
        <div className="btv-maker-list">
          {makers.filter(m => products.some(p => p.makerId === m.id)).map(maker => (
            <a key={maker.id} href={'/beyond-the-veil/makers/' + encodeURIComponent(maker.slug)} className="btv-card">
              <div className="btv-card-body">
                <h3>{maker.studioName}</h3>
                <p className="btv-muted">By {maker.displayName}</p>
                {maker.bio && !/maryann/i.test(maker.displayName) && <p className="btv-muted">{maker.bio}</p>}
              </div>
            </a>
          ))}
        </div>
      </section>

      <section className="btv-panel">
        <h2>Would you like to open your own shop here?</h2>
        <p>
          {viewer.maker
            ? 'Your shop lives in Maker Studio. There you can add your shop name, story, and photo, list your work with pictures, and see reservations as they come in.'
            : 'You are welcome to open a shop at Beyond the Veil. Tell us a little about what you make, and once the shop team says yes, you can add your photos and listings and share them with shoppers.'}
        </p>
        <a href={viewer.maker ? '/beyond-the-veil/dashboard' : '/beyond-the-veil/apply'} className="btv-btn">Open your shop</a>
      </section>
    </>
  )
}
