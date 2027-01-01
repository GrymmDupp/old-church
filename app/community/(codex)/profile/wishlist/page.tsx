import { page, H1, muted, link } from '@/components/community/ui'
import { getSession } from '@/lib/auth/session'
import { redirect } from 'next/navigation'
import { getWishlistProductIds } from '@/lib/data/btv-wishlist'
import { getPublicShopCatalog } from '@/lib/data/beyond-the-veil'
import { getPrivacySettings } from '@/lib/data/pagan-features'
import ProductCard from '@/components/beyond-the-veil/ProductCard'
import '@/app/beyond-the-veil/btv.css'

export const dynamic = 'force-dynamic'

export default async function AltarWishlistPage() {
  const session = await getSession()
  if (!session) redirect('/login?next=' + encodeURIComponent('/community/profile/wishlist'))

  const privacy = await getPrivacySettings()
  const ids = await getWishlistProductIds()
  const catalog = await getPublicShopCatalog()
  const saved = ids
    .map(id => catalog.products.find(p => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community" style={link}>Community Home</a>
        {' / '}
        <a href="/community/profile" style={link}>My Profile</a>
        {' / '}
        Altar Wishlist
      </p>
      <H1>My Altar Wishlist</H1>
      <p style={muted}>
        These are the pieces you saved. Only you can see this list.
      </p>
      {privacy.neutralInApp ? (
        <p style={muted}>Your saved pieces are tucked away while Broom Closet mode is on.</p>
      ) : saved.length === 0 ? (
        <p style={muted}>
          You have not saved any pieces yet. When you find something you love in Beyond the Veil, tap the heart to save it here.
        </p>
      ) : (
        <div className="btv-shell" style={{ background: 'transparent' }}>
          <div className="btv-masonry">
            {saved.map(product => (
              <div key={product.id} className="btv-masonry-item">
                <ProductCard product={product} masonry />
              </div>
            ))}
          </div>
        </div>
      )}
      {!privacy.neutralInApp && (
        <p style={{ marginTop: 24 }}>
          <a href="/beyond-the-veil" style={link}>Back to the Beyond the Veil shelves</a>
        </p>
      )}
    </main>
  )
}
