import { BTV_BARTER_ENABLED } from '@/lib/beyond-the-veil/types'
import type { Metadata } from 'next'
import { btvSocialMetadata } from '@/lib/beyond-the-veil/metadata'
import { getBtvViewerContext, getPublicShopCatalog } from '@/lib/data/beyond-the-veil'
import { BTV_STORE_INFO } from '@/lib/beyond-the-veil/types'
import ProductCard from '@/components/beyond-the-veil/ProductCard'
import { pickFeaturedProducts } from '@/lib/beyond-the-veil/featured'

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

export default async function BeyondTheVeilHome({
  searchParams,
}: {
  searchParams?: { category?: string; q?: string; trade?: string; artist?: string; sort?: string; gather?: string }
}) {
  const [{ anchorShop, makers, products, activePerks }, viewer] = await Promise.all([
    getPublicShopCatalog(),
    getBtvViewerContext(),
  ])

  const selectedCategory = searchParams?.category?.trim() ?? ''
  const query = searchParams?.q?.trim().toLowerCase() ?? ''
  const tradeOnly = BTV_BARTER_ENABLED && searchParams?.trade === '1'
  const artistSlug = searchParams?.artist?.trim() ?? ''
  const sortRaw = searchParams?.sort?.trim() ?? ''
  const gatherIds = (searchParams?.gather ?? '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 40)
  const sort = ['newest', 'price-asc', 'price-desc', 'az'].includes(sortRaw) ? sortRaw : 'newest'
  const selectedArtist = artistSlug ? makers.find(m => m.slug === artistSlug) ?? null : null

  const categories = Array.from(new Set(products.map(p => p.category))).sort()
  const artists = makers
    .filter(m => products.some(p => p.makerId === m.id))
    .sort((a, b) => a.studioName.localeCompare(b.studioName))

  const words = query.split(/\s+/).filter(Boolean)
  const filtered = products.filter(p => {
    if (gatherIds.length && !gatherIds.includes(p.id)) return false
    if (gatherIds.length && p.pricePending) return false
    if (gatherIds.length && !(p.onlineQty > 0 || p.instoreQty > 0 || p.madeToOrder)) return false
    if (selectedCategory && p.category !== selectedCategory) return false
    if (tradeOnly && !p.acceptsBarterTrade) return false
    if (selectedArtist && p.makerId !== selectedArtist.id) return false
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

  const featured = pickFeaturedProducts(products)

  const shelfHref = (changes: Record<string, string | null>) => {
    const params = new URLSearchParams()
    const current: Record<string, string> = {
      q: searchParams?.q?.trim() ?? '',
      category: selectedCategory,
      trade: tradeOnly ? '1' : '',
      artist: selectedArtist ? selectedArtist.slug : '',
      sort: sort === 'newest' ? '' : sort,
    }
    for (const [k, v] of Object.entries({ ...current, ...changes })) {
      if (v) params.set(k, v)
    }
    const qs = params.toString()
    return '/beyond-the-veil' + (qs ? '?' + qs : '') + '#btv-catalog-title'
  }
  const hasFilters = Boolean(selectedCategory || query || tradeOnly || selectedArtist || sort !== 'newest')

  return (
    <>
      <section className="btv-hero" aria-labelledby="btv-home-title">
        <h1 id="btv-home-title" className="btv-hero-image">
          <picture>
            <source type="image/webp" srcSet="/beyond-the-veil/hero.webp" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/beyond-the-veil/hero.jpg"
              alt="Beyond the Veil — A Bewitching Bespoke Boutique"
              width={1640}
              height={924}
              fetchPriority="high"
            />
          </picture>
        </h1>
        {products.some(p => p.status === 'published' && p.pricePending) && (
          <p className="btv-prototype-note" role="note" style={{ margin: '16px 0 0', fontFamily: '"Newsreader", Georgia, serif' }}>
            Prices are coming soon. Stop by the shop or ask us about any piece.
          </p>
        )}
        <p className="btv-muted" style={{ color: '#d4a496', fontWeight: 600 }}>
          {BTV_STORE_INFO.address} · {BTV_STORE_INFO.hours}
        </p>
        <p className="btv-hero-lead">
          {anchorShop?.description ??
            'An old-world shoppe in Horton, Michigan celebrating hand-crafted altar supplies, herbs, teas, original art, and local makers.'}
        </p>
        <div className="btv-badges">
          <span className="btv-badge">101 Main St, Horton, Michigan</span>
          <span className="btv-badge">Phone: {BTV_STORE_INFO.phone}</span>
          {BTV_BARTER_ENABLED && <span className="btv-badge btv-badge-trade">Cash, barter &amp; trade welcome</span>}
        </div>
        <div className="btv-prototype-note">
          <strong>Shop preview:</strong> Browse freely without signing in. Reserve online and pick up at the shop, or ask a question — no online payments are charged yet.
        </div>
      </section>

      <section className="btv-panel btv-team" aria-label="Beyond the Veil shop team">
        <ul>
          <li>Grymm &amp; Gussy</li>
          <li>Maryann Peyterson, business partner and store keeper</li>
        </ul>
        {!hasFilters && (
          <figure style={{ margin: '20px 0 0', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 20 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/beyond-the-veil/shop-interior.webp"
              alt="Inside Beyond the Veil, with handmade goods, crystals, and glassware arranged beside sunny windows"
              width={480}
              height={853}
              loading="lazy"
              style={{ width: '100%', maxWidth: 340, height: 'auto', borderRadius: 12 }}
            />
            <figcaption style={{ flex: '1 1 260px' }}>
              <h2 style={{ marginTop: 0 }}>Come inside our shoppe</h2>
              <p className="btv-muted">Every corner of Beyond the Veil is filled with handmade treasures, curiosities, and things for your own practice. We would love to welcome you at 101 Main St.</p>
            </figcaption>
          </figure>
        )}
      </section>

      {!hasFilters && featured.length > 0 && (
        <section aria-labelledby="btv-featured-title" className="btv-featured">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
            <h2 id="btv-featured-title">Featured on the shelves</h2>
            <a href="#btv-catalog-title" className="btv-muted">See everything below</a>
          </div>
          <p className="btv-muted" style={{ margin: 0, maxWidth: '66ch' }}>
            A few favorites from our makers to start your visit. Scroll down to browse the full shelves.
          </p>
          <div className="btv-grid">
            {featured.map(product => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="btv-catalog-title" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
          <h2 id="btv-catalog-title">Browse the shelves</h2>
          <span className="btv-muted">
            Showing {filtered.length} of {products.length} published {products.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        <form method="get" action="/beyond-the-veil" className="btv-browse" role="search" aria-label="Search and sort the shelves">
          <div className="btv-browse-search">
            <label htmlFor="btv-q">Search the shelves</label>
            <input
              id="btv-q"
              type="search"
              name="q"
              defaultValue={searchParams?.q ?? ''}
              placeholder="Try lavender, soap, Jessica, or a maker's name"
            />
          </div>
          <div className="btv-browse-field">
            <label htmlFor="btv-artist">By artist</label>
            <select id="btv-artist" name="artist" defaultValue={selectedArtist?.slug ?? ''}>
              <option value="">All artists</option>
              {artists.map(m => (
                <option key={m.id} value={m.slug}>
                  {m.studioName} ({m.displayName})
                </option>
              ))}
            </select>
          </div>
          <div className="btv-browse-field">
            <label htmlFor="btv-sort">Sort by</label>
            <select id="btv-sort" name="sort" defaultValue={sort}>
              <option value="newest">Newest</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="az">A to Z</option>
            </select>
          </div>
          {selectedCategory && <input type="hidden" name="category" value={selectedCategory} />}
          {tradeOnly && <input type="hidden" name="trade" value="1" />}
          <div className="btv-browse-actions">
            <button type="submit" className="btv-btn">Show results</button>
            {hasFilters && (
              <a href="/beyond-the-veil#btv-catalog-title" className="btv-btn btv-btn-secondary">Clear</a>
            )}
          </div>
        </form>

        {selectedArtist && (
          <p className="btv-artist-note">
            Showing work by <strong>{selectedArtist.studioName}</strong>, by {selectedArtist.displayName}.{' '}
            <a href={'/beyond-the-veil/makers/' + encodeURIComponent(selectedArtist.slug)}>Visit {selectedArtist.studioName}&apos;s storefront</a>
          </p>
        )}

        <div className="btv-filters" aria-label="Filter by category">
          <a href={shelfHref({ category: null })} className="btv-filter-pill" aria-current={!selectedCategory ? 'page' : undefined}>
            All categories
          </a>
          {categories.map(cat => (
            <a
              key={cat}
              href={shelfHref({ category: cat })}
              className="btv-filter-pill"
              aria-current={selectedCategory === cat ? 'page' : undefined}
            >
              {cat}
            </a>
          ))}
          {BTV_BARTER_ENABLED && (
          <a
            href={shelfHref({ trade: tradeOnly ? null : '1' })}
            className="btv-filter-pill"
            aria-current={tradeOnly ? 'page' : undefined}
          >
            Open to trade
          </a>
          )}
        </div>

        {artists.length > 0 && (
          <div className="btv-filters" aria-label="Browse by artist">
            <span className="btv-muted" style={{ alignSelf: 'center' }}>By artist:</span>
            {artists.map(m => (
              <span key={m.id} className="btv-artist-chip">
                <a
                  href={shelfHref({ artist: selectedArtist?.id === m.id ? null : m.slug })}
                  className="btv-filter-pill"
                  aria-current={selectedArtist?.id === m.id ? 'page' : undefined}
                >
                  {m.studioName}
                </a>
                <a href={'/beyond-the-veil/makers/' + encodeURIComponent(m.slug)} className="btv-artist-store" aria-label={'Visit ' + m.studioName + ' storefront'}>
                  Storefront
                </a>
              </span>
            ))}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="btv-panel">
            <p style={{ margin: 0 }}>No items matched your search right now. Try clearing your filters to see everything on the shelves.</p>
          </div>
        ) : (
          <div className="btv-grid">
            {filtered.map(product => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <section id="makers" aria-labelledby="btv-makers-title" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <h2 id="btv-makers-title">Meet our makers</h2>
        <p className="btv-muted" style={{ maxWidth: '66ch' }}>
          Anyone can apply to open a storefront here. Makers who belong to the Artisan Guild carry the Purple Door Artisan badge.
        </p>

        <div className="btv-grid">
          {makers.map(maker => (
            <a key={maker.id} href={'/beyond-the-veil/makers/' + encodeURIComponent(maker.slug)} className="btv-card">
              <div className="btv-card-body">
                <div className="btv-badges">
                  {maker.isPurpleDoorArtisan && (
                    <span className="btv-badge btv-badge-artisan">Purple Door Artisan</span>
                  )}
                  <span className="btv-badge">{maker.town}</span>
                </div>
                <h3>{maker.studioName}</h3>
                <p className="btv-muted" style={{ color: '#d4a496' }}>By {maker.displayName}</p>
                {maker.bio && <p className="btv-muted">{maker.bio}</p>}
                {maker.craftLanes.length > 0 && (
                  <div className="btv-badges" style={{ marginTop: 'auto', paddingTop: 10 }}>
                    {maker.craftLanes.slice(0, 4).map(lane => (
                      <span key={lane} className="btv-badge">{lane}</span>
                    ))}
                  </div>
                )}
              </div>
            </a>
          ))}
        </div>
      </section>

      {activePerks.length > 0 && (
        <section className="btv-panel" aria-labelledby="btv-perks-title">
          <h2 id="btv-perks-title">Purple Door Artisan perks</h2>
          <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8 }}>
            {activePerks.map(perk => (
              <li key={perk.id}>
                <strong>{perk.title}:</strong> {perk.description}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="btv-panel" aria-labelledby="btv-sell-title">
        <h2 id="btv-sell-title">Would you like to open your own shop here?</h2>
        <p style={{ margin: 0, maxWidth: '66ch' }}>
          {viewer.maker
            ? 'Your shop lives in Maker Studio. There you can add your shop name, story, and photo, list your work with pictures, and see reservations as they come in.'
            : 'You are welcome to open a shop at Beyond the Veil. Tell us a little about what you make, and once the shop team says yes, you can add your photos and listings and share them with shoppers.'}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {viewer.maker ? (
            <a href="/beyond-the-veil/dashboard" className="btv-btn">Open your shop</a>
          ) : (
            <a href="/beyond-the-veil/apply" className="btv-btn">Open your shop</a>
          )}
          {viewer.isShopAdmin && viewer.role !== 'admin' && viewer.role !== 'steward' && (
            <a href="/beyond-the-veil/admin/shop" className="btv-btn btv-btn-secondary">Manage the Beyond the Veil shop</a>
          )}
        </div>
      </section>
    </>
  )
}
