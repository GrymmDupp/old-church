import { createServiceSupabase } from '@/lib/supabase/server'
import ClaimLinksAdmin, { type ClaimLinkRow } from '@/components/beyond-the-veil/ClaimLinksAdmin'
import AdminPrivateLinks, { type PrivateLink } from '@/components/beyond-the-veil/AdminPrivateLinks'
import { BTV_BARTER_ENABLED } from '@/lib/beyond-the-veil/types'
import { getBtvViewerContext, getShopAdminDashboardData, getShopConsignmentSettings } from '@/lib/data/beyond-the-veil'
import RelatedCompendiumPicker from '@/components/beyond-the-veil/RelatedCompendiumPicker'
import { compendiumChoices } from '@/lib/shop/related-products'
import AdminPriceFields from '@/components/beyond-the-veil/AdminPriceFields'
import ShopPriceReview, { ShopReviewFilters, thumb, type ReviewFilter } from '@/components/beyond-the-veil/ShopPriceReview'
import { publishProductWithPriceAction } from '@/app/admin/shop/publish-actions'
import {
  createPerkAction,
  updateConsignmentSettingsAction,
  updateMakerApprovalAction,
  updateOrderAdminAction,
  updatePerkAction,
  updateProductAdminAction,
  setFeaturedPinAction,
  createHouseProductAction,
  linkShopPartnerAction,
} from '@/app/admin/shop/actions'

export const dynamic = 'force-dynamic'

const cardStyle: React.CSSProperties = {
  background: '#2a1531',
  border: '1px solid rgba(212, 164, 150, 0.35)',
  borderRadius: 14,
  padding: 18,
  marginBottom: 14,
}

const inputStyle: React.CSSProperties = {
  background: '#1e0c23',
  color: '#fcf4f3',
  border: '1px solid rgba(212, 164, 150, 0.45)',
  borderRadius: 8,
  padding: '8px 10px',
  fontSize: 15,
}

const btnStyle: React.CSSProperties = {
  background: '#8f5b52',
  color: '#fcf4f3',
  border: '1px solid #d4a496',
  borderRadius: 10,
  padding: '9px 14px',
  fontSize: 15,
  cursor: 'pointer',
}

export default async function AdminShopPage({ searchParams }: { searchParams?: { settings?: string; partner?: string; filter?: string; review?: string; item?: string } }) {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.isShopAdmin) {
    return (
      <section className="btv-panel">
        <h1>Beyond the Veil shop admin</h1>
        <p>Please sign in with a shop admin account.</p>
        <a className="btv-btn" href="/login?next=%2Fbeyond-the-veil%2Fadmin">Sign in</a>
      </section>
    )
  }

  const [{ makers, products, perks, orders, shopAdmins }, settings] = await Promise.all([
    getShopAdminDashboardData(),
    getShopConsignmentSettings(),
  ])

  const claimRows: ClaimLinkRow[] = []
  if (viewer.role === 'admin') {
    const service = createServiceSupabase()
    if (service) {
      const [shopsRes, makersRes, adminsRes, claimsRes] = await Promise.all([
        service.from('btv_shops').select('id,name,shop_kind,status'),
        service.from('btv_makers').select('id,shop_id,studio_name,display_name,user_id'),
        service.from('btv_shop_admins').select('id,display_name,user_id,is_active'),
        service.from('btv_shop_claims').select('id,shop_id,maker_id,shop_admin_id,intended_role,expires_at,used_at,revoked_at'),
      ])
      const shops = shopsRes.data ?? []
      const makerRows = makersRes.data ?? []
      const claims = claimsRes.data ?? []
      const now = Date.now()
      const activeFor = (pred: (c: { maker_id: string | null; shop_admin_id: string | null; used_at: string | null; revoked_at: string | null; expires_at: string }) => boolean) =>
        claims.find(c => !c.used_at && !c.revoked_at && new Date(c.expires_at).getTime() > now && pred(c)) ?? null

      const maryann = (adminsRes.data ?? []).find(row => row.id === 'a3e274e8-9f97-4a43-9dce-118e1a362c57')
      const anchor = shops.find(shop => shop.shop_kind === 'anchor')
      if (maryann && anchor) {
        const active = activeFor(c => c.shop_admin_id === maryann.id)
        const claimedName = maryann.user_id ? maryann.display_name : null
        claimRows.push({
          key: 'admin-' + maryann.id,
          shopId: anchor.id,
          makerId: null,
          shopAdminId: maryann.id,
          intendedRole: 'shop_admin',
          shopName: anchor.name,
          personName: maryann.display_name + ' · shop admin',
          claimed: Boolean(maryann.user_id),
          activeClaimId: active?.id ?? null,
          status: claimedName
            ? 'Claimed by ' + claimedName
            : active
              ? 'Link active until ' + new Date(active.expires_at).toLocaleDateString('en-US', { timeZone: 'America/Detroit', month: 'long', day: 'numeric', year: 'numeric' })
              : 'Unclaimed',
        })
      }

      for (const maker of makerRows) {
        const shop = shops.find(s => s.id === maker.shop_id)
        if (!shop) continue
        const active = activeFor(c => c.maker_id === maker.id)
        claimRows.push({
          key: 'maker-' + maker.id,
          shopId: shop.id,
          makerId: maker.id,
          shopAdminId: null,
          intendedRole: 'maker_owner',
          shopName: maker.studio_name || shop.name,
          personName: maker.display_name || maker.studio_name,
          claimed: Boolean(maker.user_id),
          activeClaimId: active?.id ?? null,
          status: maker.user_id
            ? 'Claimed by ' + (maker.display_name || maker.studio_name)
            : active
              ? 'Link active until ' + new Date(active.expires_at).toLocaleDateString('en-US', { timeZone: 'America/Detroit', month: 'long', day: 'numeric', year: 'numeric' })
              : 'Unclaimed',
        })
      }
    }
  }

  const reviewFilter: ReviewFilter = searchParams?.filter === 'needs-price' || searchParams?.filter === 'drafts' || searchParams?.filter === 'price-pending' ? searchParams.filter : ''
  const anchorDrafts = products.filter(p => p.ownershipType === 'shop_owned')
  const makerProducts = products.filter(p => p.ownershipType === 'maker_consignment')

  const privateMakerLinks = new Map<string, PrivateLink[]>()
  const privateProductLinks = new Map<string, PrivateLink[]>()
  if (!reviewFilter) {
    const service = createServiceSupabase()
    if (service) {
      const [makerSources, productSources] = await Promise.all([
        service.from('btv_maker_sources').select('maker_id,shop_id,private_links'),
        service.from('btv_product_sources').select('product_id,private_links').neq('private_links', '[]'),
      ])
      for (const maker of makers) {
        const links = (makerSources.data ?? [])
          .filter(row => row.maker_id === maker.id || (maker.shopId && row.shop_id === maker.shopId))
          .flatMap(row => (row.private_links ?? []) as PrivateLink[])
        if (links.length) privateMakerLinks.set(maker.id, links)
      }
      for (const row of productSources.data ?? []) {
        privateProductLinks.set(String(row.product_id), (row.private_links ?? []) as PrivateLink[])
      }
    }
  }

  if (reviewFilter) {
    return (
      <main style={{ maxWidth: 1040, margin: '0 auto', padding: '24px 20px 64px', color: '#fcf4f3', fontFamily: '"Newsreader", Georgia, serif' }}>
        <p style={{ margin: '0 0 8px', fontSize: 14 }}>
          <a href="/beyond-the-veil/admin" style={{ color: '#d4a496' }}>Back to shop admin</a> ·{' '}
          <a href="/beyond-the-veil" style={{ color: '#d4a496' }}>View the shop</a>
        </p>
        <h1 style={{ fontFamily: '"Almendra Display", Georgia, serif', color: '#fcf4f3', margin: '0 0 8px' }}>
          Beyond the Veil — Shop Admin
        </h1>
        <ShopReviewFilters products={products} filter={reviewFilter} review={typeof searchParams?.review === 'string' ? searchParams.review : undefined} item={typeof searchParams?.item === 'string' ? searchParams.item : undefined} />
        <ShopPriceReview products={products} filter={reviewFilter} />
      </main>
    )
  }

  return (
    <main style={{ maxWidth: 1040, margin: '0 auto', padding: '24px 20px 64px', color: '#fcf4f3', fontFamily: '"Newsreader", Georgia, serif' }}>
      <p style={{ margin: '0 0 8px', fontSize: 14, color: '#dfd0df' }}>
        <a href="/beyond-the-veil/admin" style={{ color: '#d4a496' }}>Back to shop admin</a> ·{' '}
        <a href="/beyond-the-veil" style={{ color: '#d4a496' }}>View public Beyond the Veil shop →</a>
      </p>

      <h1 style={{ fontFamily: '"Almendra Display", Georgia, serif', color: '#fcf4f3', margin: '0 0 8px' }}>
        Beyond the Veil — Shop Admin
      </h1>
      <p style={{ color: '#dfd0df', marginTop: 0 }}>
        Approve makers and listings, manage Beyond the Veil’s in-store draft inventory, configure Artisan Guild perks, and track reservations and questions.
        No live payment processing is connected yet.
      </p>

      <ShopReviewFilters products={products} filter={reviewFilter} review={typeof searchParams?.review === 'string' ? searchParams.review : undefined} item={typeof searchParams?.item === 'string' ? searchParams.item : undefined} />

      <section id="shop-settings" style={{ marginTop: 28 }}>
        <h2 style={{ fontFamily: '"Almendra Display", Georgia, serif', color: '#d4a496' }}>Shop settings</h2>
        <div style={cardStyle}>
          {searchParams?.settings === 'saved' && <p role="status">Shop settings saved.</p>}
          {searchParams?.settings === 'invalid' && (
            <p role="alert">Enter a Purple Door share between 0 and 100, and a payout note of up to 300 characters.</p>
          )}
          {searchParams?.settings === 'error' && <p role="alert">The settings could not be saved. Please try again.</p>}
          {settings ? (
            <>
              <p style={{ marginTop: 0 }}>
                <strong>
                  {(10000 - settings.commissionBps) / 100}% artist / {settings.commissionBps / 100}% Purple Door
                </strong>
                {' · '}{settings.payoutNote}
              </p>
              <p style={{ color: '#dfd0df' }}>
                Default consignment terms are based on the January 2026 Artisan Consignment Agreement.
                Changing the default also updates shops using the previous default. This does not enable online payments.
              </p>
              <form action={updateConsignmentSettingsAction} style={{ display: 'grid', gap: 12 }}>
                <label style={{ display: 'grid', gap: 6 }}>
                  Purple Door commission (%)
                  <input
                    type="number"
                    name="commissionPercent"
                    min={0}
                    max={100}
                    step={0.01}
                    required
                    defaultValue={settings.commissionBps / 100}
                    style={{ ...inputStyle, fontFamily: '"Newsreader", Georgia, serif', maxWidth: 200 }}
                  />
                </label>
                <p style={{ margin: 0, color: '#dfd0df' }}>The artist receives the remaining percentage.</p>
                <label style={{ display: 'grid', gap: 6 }}>
                  Payout note
                  <input
                    type="text"
                    name="payoutNote"
                    required
                    maxLength={300}
                    defaultValue={settings.payoutNote}
                    style={{ ...inputStyle, fontFamily: '"Newsreader", Georgia, serif', width: '100%', boxSizing: 'border-box' }}
                  />
                </label>
                <div>
                  <button type="submit" style={{ ...btnStyle, fontFamily: '"Newsreader", Georgia, serif' }}>Save shop settings</button>
                </div>
              </form>
            </>
          ) : (
            <p role="alert" style={{ margin: 0 }}>Shop settings are unavailable right now. Please refresh the page.</p>
          )}
        </div>
      </section>

      <section style={{ marginTop: 28 }}>
        <h2 id="shop-admins" style={{ fontFamily: '"Almendra Display", Georgia, serif', color: '#d4a496' }}>
          1. Shop admins ({shopAdmins.length})
        </h2>
        <div style={cardStyle}>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10 }}>
            {shopAdmins.map(sa => (
              <li key={sa.id} style={{ borderBottom: '1px solid rgba(212,164,150,0.2)', paddingBottom: 10 }}>
                <strong>{sa.displayName}</strong> — {sa.roleLabel}{' '}
                <span style={{ color: sa.userId ? '#a8e6cf' : '#e6c77a', fontSize: 14 }}>
                  ({sa.userId ? 'Linked account' : 'Unassigned — awaiting app account'})
                </span>
                {sa.notes && <div style={{ color: '#dfd0df', fontSize: 14, marginTop: 2 }}>{sa.notes}</div>}
                {!sa.userId && (
                  <form action={linkShopPartnerAction} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 8 }}>
                    <input type="hidden" name="adminId" value={sa.id} />
                    <label htmlFor={'partner-email-' + sa.id} style={{ fontSize: 14 }}>
                      Email {sa.displayName} will use to sign in
                    </label>
                    <input
                      id={'partner-email-' + sa.id}
                      name="email"
                      type="email"
                      required
                      defaultValue={sa.email ?? ''}
                      placeholder="name@example.com"
                      style={inputStyle}
                    />
                    <button type="submit" style={btnStyle}>Save email and link</button>
                  </form>
                )}
                {!sa.userId && sa.email && (
                  <div style={{ color: '#dfd0df', fontSize: 14, marginTop: 4 }}>
                    Saved email: {sa.email}. When {sa.displayName} signs up or signs in with this email, the account is linked automatically.
                  </div>
                )}
              </li>
            ))}
          </ul>
          {searchParams?.partner === 'linked' && (
            <p role="status" style={{ color: '#a8e6cf', margin: '10px 0 0' }}>The email is saved and the account is linked. The partner can open Maker Studio now.</p>
          )}
          {searchParams?.partner === 'saved' && (
            <p role="status" style={{ color: '#a8e6cf', margin: '10px 0 0' }}>The email is saved. When the partner signs up or signs in with it, the account will be linked automatically.</p>
          )}
          {searchParams?.partner === 'invalid' && (
            <p role="status" style={{ color: '#e6c77a', margin: '10px 0 0' }}>Please enter a valid email address.</p>
          )}
          <p style={{ color: '#dfd0df', fontSize: 14, margin: '10px 0 0' }}>
            Stewards (office staff) can also review and approve makers, listings, and orders here.
          </p>
        </div>
      </section>

      {viewer.role === 'admin' && (
        <section id="claim-links" style={{ marginTop: 28 }}>
          <h2 style={{ fontFamily: '"Almendra Display", Georgia, serif', color: '#d4a496' }}>Claim links</h2>
          <div style={cardStyle}>
            <ClaimLinksAdmin rows={claimRows} />
          </div>
        </section>
      )}

      <section style={{ marginTop: 28 }}>
        <h2 style={{ fontFamily: '"Almendra Display", Georgia, serif', color: '#d4a496' }}>
          2. Makers ({makers.length})
        </h2>
        {makers.map(maker => (
          <div key={maker.id} style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <strong style={{ fontSize: 18 }}>{maker.studioName}</strong> ({maker.displayName}) · {maker.town}
                {maker.isPurpleDoorArtisan && (
                  <span style={{ marginLeft: 8, padding: '2px 8px', borderRadius: 999, border: '1px solid #d4a496', fontSize: 13 }}>
                    Purple Door Artisan
                  </span>
                )}
              </div>
              <a href={'/beyond-the-veil/makers/' + encodeURIComponent(maker.slug)} style={{ color: '#d4a496', fontSize: 14 }}>
                Storefront →
              </a>
            </div>
            {maker.bio && <p style={{ color: '#dfd0df', fontSize: 15, margin: '8px 0' }}>{maker.bio}</p>}
            <AdminPrivateLinks links={privateMakerLinks.get(maker.id) ?? []} />
            <form action={updateMakerApprovalAction} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginTop: 10 }}>
              <input type="hidden" name="makerId" value={maker.id} />
              <input type="hidden" name="shopId" value={maker.shopId ?? ''} />
              <select name="approvalStatus" defaultValue={maker.approvalStatus} style={inputStyle}>
                <option value="pending">Pending review</option>
                <option value="approved">Approved</option>
                <option value="paused">Paused</option>
                <option value="rejected">Rejected</option>
              </select>
              <label style={{ fontSize: 14 }}>
                <input type="checkbox" name="isFeatured" defaultChecked={maker.isFeatured} /> Featured maker
              </label>
              <button type="submit" style={btnStyle}>Save maker status</button>
            </form>
          </div>
        ))}
      </section>

      <section id="featured-items" style={{ marginTop: 28 }}>
        <h2 style={{ fontFamily: '"Almendra Display", Georgia, serif', color: '#d4a496' }}>Featured items on the shop page</h2>
        <div style={cardStyle}>
          <p style={{ margin: '0 0 10px', color: '#dfd0df' }}>
            Pin up to 8 published items to show them first in “Featured on the shelves.” If nothing is pinned, the shop picks a mix automatically, favoring items with photos and rotating across makers and categories.
          </p>
          {products.filter(p => p.status === 'published').length === 0 ? (
            <p style={{ margin: 0 }}>No published items yet.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
              {products
                .filter(p => p.status === 'published')
                .sort((a, b) => Number(b.featuredRank !== null) - Number(a.featuredRank !== null) || (a.featuredRank ?? 0) - (b.featuredRank ?? 0) || a.title.localeCompare(b.title))
                .map(p => (
                  <li key={p.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(212,164,150,0.2)', paddingBottom: 8 }}>
                    <span>
                      <strong>{p.title}</strong>{' '}
                      <span style={{ color: '#d4a496', fontSize: 14 }}>
                        {p.maker?.studioName ?? p.shop?.name ?? 'Beyond the Veil'}
                        {p.photos.length > 0 ? ' · has a photo' : ' · no photo yet'}
                        {p.featuredRank !== null ? ' · pinned' : ''}
                      </span>
                    </span>
                    <form action={setFeaturedPinAction}>
                      <input type="hidden" name="productId" value={p.id} />
                      <input type="hidden" name="pin" value={p.featuredRank !== null ? 'off' : 'on'} />
                      <button type="submit" style={btnStyle}>{p.featuredRank !== null ? 'Unpin' : 'Pin to featured'}</button>
                    </form>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </section>

      <section id="shop-house-inventory" style={{ marginTop: 28 }}>
        <h2 style={{ fontFamily: '"Almendra Display", Georgia, serif', color: '#d4a496' }}>
          3. Beyond the Veil anchor shop inventory ({anchorDrafts.length})
        </h2>
        <p style={{ color: '#dfd0df', fontSize: 15 }}>
          These shop-owned items start as hidden drafts until Grymm or Maryann confirm prices, quantities, and photos.
          The seller for these items is Beyond the Veil.
        </p>
        <form action={createHouseProductAction} style={cardStyle}>
          <strong style={{ display: 'block', marginBottom: 8, color: '#d4a496' }}>Add a Beyond the Veil house product</strong>
          <p style={{ color: '#dfd0df', fontSize: 14, marginTop: 0 }}>
            New house products stay hidden until you publish them. Nothing is added unless you fill this in.
          </p>
          <div style={{ display: 'grid', gap: 10 }}>
            <label style={{ fontSize: 14 }}>
              Name
              <input name="title" required maxLength={160} style={{ ...inputStyle, display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 4 }} />
            </label>
            <label style={{ fontSize: 14 }}>
              Category
              <select name="category" defaultValue="Herbs & Botanicals" style={{ ...inputStyle, display: 'block', marginTop: 4 }}>
                <option>Herbs & Botanicals</option>
                <option>Crystals & Stones</option>
                <option>Teas</option>
                <option>Spell Kits</option>
                <option>Candles</option>
                <option>Tools</option>
                <option>Jewelry</option>
                <option>Books &amp; Journals</option>
                <option>Bags &amp; Clothing</option>
                <option>Dolls &amp; Curiosities</option>
                <option>Incense</option>
                <option>Oils</option>
                <option>Tea Things &amp; Glassware</option>
                <option>Home &amp; Altar</option>
                <option>Readings &amp; Services</option>
              </select>
            </label>
            <label style={{ fontSize: 14 }}>
              Short description
              <input name="subtitle" maxLength={200} style={{ ...inputStyle, display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 4 }} />
            </label>
            <label style={{ fontSize: 14 }}>
              Ingredients or materials
              <input name="ingredientsMaterials" maxLength={1500} style={{ ...inputStyle, display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 4 }} />
            </label>
            <label style={{ fontSize: 14 }}>
              Botanical tags
              <input name="botanicalTags" placeholder="Lavender, Sage" style={{ ...inputStyle, display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 4 }} />
            </label>
            <label style={{ fontSize: 14 }}>
              Moon or ritual tags
              <input name="moonTags" placeholder="Full Moon" style={{ ...inputStyle, display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 4 }} />
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <label style={{ fontSize: 14 }}>
                Price ($)
                <input name="priceDollars" type="number" step="0.01" min="0" style={{ ...inputStyle, display: 'block', width: 110, marginTop: 4 }} />
              </label>
              <label style={{ fontSize: 14 }}>
                Online qty
                <input name="onlineQty" type="number" min="0" defaultValue={0} style={{ ...inputStyle, display: 'block', width: 90, marginTop: 4 }} />
              </label>
              <label style={{ fontSize: 14 }}>
                In-store qty
                <input name="instoreQty" type="number" min="0" defaultValue={0} style={{ ...inputStyle, display: 'block', width: 90, marginTop: 4 }} />
              </label>
              <label style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                <input type="checkbox" name="madeToOrder" /> Made to order
              </label>
            </div>
            <RelatedCompendiumPicker choices={compendiumChoices()} selected={[]} />
            <div>
              <button type="submit" style={btnStyle}>Save house product as a draft</button>
            </div>
          </div>
        </form>
        {anchorDrafts.map(p => (
          <div key={p.id} style={cardStyle}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 10 }}>
              {p.photos[0] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumb(p.photos[0])} alt="" loading="lazy" width={72} height={72} style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }} />
              )}
              <div>
                <strong>{p.title}</strong> <span style={{ color: '#d4a496', fontSize: 14 }}>({p.category} · {p.status}{p.pricePending ? ' · Price pending' : ''})</span>
                {p.attributionNote && <div style={{ color: '#dfd0df', fontSize: 14, marginTop: 3 }}>{p.attributionNote}</div>}
              </div>
            </div>
            {p.subtitle && <p style={{ color: '#dfd0df', fontSize: 14, margin: '4px 0 10px' }}>{p.subtitle}</p>}
            <form action={updateProductAdminAction} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <input type="hidden" name="productId" value={p.id} />
              <label style={{ fontSize: 14 }}>
                Status:{' '}
                <select name="status" defaultValue={p.status} style={inputStyle}>
                  <option value="draft">Draft (hidden)</option>
                  <option value="pending_approval">Pending approval</option>
                  <option value="published">Published</option>
                  <option value="sold_out">Sold out</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
              <AdminPriceFields key={p.id + "-" + String(p.priceCents) + "-" + String(Boolean(p.pricePending))} title={p.title} priceCents={p.priceCents} pricePending={Boolean(p.pricePending)} inputStyle={inputStyle} />
              <label style={{ fontSize: 14 }}>
                In-store qty:{' '}
                <input name="instoreQty" type="number" min="0" defaultValue={p.instoreQty} style={{ ...inputStyle, width: 72 }} />
              </label>
              <label style={{ fontSize: 14 }}>
                Online qty:{' '}
                <input name="onlineQty" type="number" min="0" defaultValue={p.onlineQty} style={{ ...inputStyle, width: 72 }} />
              </label>
              <RelatedCompendiumPicker choices={compendiumChoices()} selected={p.relatedCompendiumIds ?? []} />
              <button type="submit" style={btnStyle}>Save</button>
              {(p.status === 'draft' || p.status === 'pending_approval') && (
                <>
                  <input type="hidden" name="includeQuantities" value="1" />
                  <button type="submit" formAction={publishProductWithPriceAction} style={{ ...btnStyle, background: '#1e0c23' }}>Publish</button>
                </>
              )}
            </form>
          </div>
        ))}
      </section>

      <section style={{ marginTop: 28 }}>
        <h2 style={{ fontFamily: '"Almendra Display", Georgia, serif', color: '#d4a496' }}>
          4. Maker listings ({makerProducts.length})
        </h2>
        {makerProducts.map(p => (
          <div key={p.id} style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <strong>{p.title}</strong>{' '}
                <span style={{ color: '#d4a496', fontSize: 14 }}>
                  by {p.maker?.studioName ?? 'Maker'} · {p.status}
                </span>
              </div>
              {p.status === 'published' && (
                <a href={'/beyond-the-veil/p/' + encodeURIComponent(p.slug)} style={{ color: '#d4a496', fontSize: 14 }}>
                  View listing →
                </a>
              )}
            </div>
            <AdminPrivateLinks links={privateProductLinks.get(p.id) ?? []} />
            <form action={updateProductAdminAction} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginTop: 10 }}>
              <input type="hidden" name="productId" value={p.id} />
              <select name="status" defaultValue={p.status} style={inputStyle}>
                <option value="draft">Draft</option>
                <option value="pending_approval">Pending approval</option>
                <option value="published">Published</option>
                <option value="sold_out">Sold out</option>
                <option value="archived">Archived</option>
              </select>
              <AdminPriceFields key={p.id + "-" + String(p.priceCents) + "-" + String(Boolean(p.pricePending))} title={p.title} priceCents={p.priceCents} pricePending={Boolean(p.pricePending)} inputStyle={inputStyle} />
              <label style={{ fontSize: 14 }}>
                In-store:{' '}
                <input name="instoreQty" type="number" min="0" defaultValue={p.instoreQty} style={{ ...inputStyle, width: 72 }} />
              </label>
              <label style={{ fontSize: 14 }}>
                Online:{' '}
                <input name="onlineQty" type="number" min="0" defaultValue={p.onlineQty} style={{ ...inputStyle, width: 72 }} />
              </label>
              <RelatedCompendiumPicker choices={compendiumChoices()} selected={p.relatedCompendiumIds ?? []} />
              <button type="submit" style={btnStyle}>Save</button>
              {(p.status === 'draft' || p.status === 'pending_approval') && (
                  <>
                    <input type="hidden" name="includeQuantities" value="1" />
                    <button type="submit" formAction={publishProductWithPriceAction} style={{ ...btnStyle, background: '#1e0c23' }}>Publish</button>
                  </>
                )}
              </form>
          </div>
        ))}
      </section>

      <section style={{ marginTop: 28 }}>
        <h2 style={{ fontFamily: '"Almendra Display", Georgia, serif', color: '#d4a496' }}>
          5. Configurable Artisan Guild perks ({perks.length})
        </h2>
        <p style={{ color: '#dfd0df', fontSize: 15 }}>
          Example perks are seeded inactive until Grymm defines and turns on the official perks for Artisan Guild makers.
        </p>
        {perks.map(perk => (
          <form key={perk.id} action={updatePerkAction} style={cardStyle}>
            <input type="hidden" name="perkId" value={perk.id} />
            <div style={{ display: 'grid', gap: 10 }}>
              <input name="title" defaultValue={perk.title} required style={inputStyle} />
              <textarea name="description" defaultValue={perk.description} rows={2} style={inputStyle} />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                <label style={{ fontSize: 14 }}>
                  <input type="checkbox" name="isActive" defaultChecked={perk.isActive} /> Active (shown publicly on shop page)
                </label>
                <button type="submit" style={btnStyle}>Save perk</button>
              </div>
            </div>
          </form>
        ))}

        <form action={createPerkAction} style={cardStyle}>
          <strong style={{ display: 'block', marginBottom: 8, color: '#d4a496' }}>Add a new perk</strong>
          <div style={{ display: 'grid', gap: 10 }}>
            <input name="title" required placeholder="Perk title" style={inputStyle} />
            <textarea name="description" required rows={2} placeholder="Describe the perk for Artisan Guild makers" style={inputStyle} />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
              <label style={{ fontSize: 14 }}>
                <input type="checkbox" name="isActive" /> Active right away
              </label>
              <button type="submit" style={btnStyle}>Add perk</button>
            </div>
          </div>
        </form>
      </section>

      <section style={{ marginTop: 28 }}>
        <h2 style={{ fontFamily: '"Almendra Display", Georgia, serif', color: '#d4a496' }}>
          6. Reservations &amp; questions ({orders.length})
        </h2>
        {orders.length === 0 ? (
          <div style={cardStyle}>
            <p style={{ margin: 0, color: '#dfd0df' }}>No reservations or questions have been submitted yet.</p>
          </div>
        ) : (
          orders.map(order => (
            <div key={order.id} style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <strong>{order.orderNumber} · {order.orderKind.replace('_', ' ')}</strong>
                <span style={{ color: '#d4a496', fontSize: 14 }}>{order.status.replace('_', ' ')}</span>
              </div>
              <p style={{ margin: '6px 0' }}>
                <strong>{order.productTitle ?? 'Item'}</strong> × {order.quantity}
                {order.makerStudioName ? ' · Maker: ' + order.makerStudioName : ' · Beyond the Veil'}
              </p>
              <p style={{ color: '#dfd0df', fontSize: 14, margin: '4px 0' }}>
                Buyer: {order.buyerName} ({order.buyerEmail}{order.buyerPhone ? ' · ' + order.buyerPhone : ''}) ·
                Pickup: {order.pickupMethod.replace('_', ' ')} · Preference: {order.paymentPreference.replace('_', ' ')}
              </p>
              {BTV_BARTER_ENABLED && order.tradeOfferDetails && (
                <p style={{ margin: '6px 0', fontSize: 15 }}><strong>Trade offer:</strong> {order.tradeOfferDetails}</p>
              )}
              {order.buyerNote && (
                <p style={{ margin: '6px 0', fontSize: 15 }}><strong>Note:</strong> {order.buyerNote}</p>
              )}
              <form action={updateOrderAdminAction} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginTop: 10 }}>
                <input type="hidden" name="orderId" value={order.id} />
                <select name="status" defaultValue={order.status} style={inputStyle}>
                  <option value="new">New</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="ready_for_pickup">Ready for pickup</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <input
                  name="staffNote"
                  defaultValue={order.staffNote ?? ''}
                  placeholder="Staff note"
                  style={{ ...inputStyle, flex: '1 1 220px' }}
                />
                <button type="submit" style={btnStyle}>Update order</button>
              </form>
            </div>
          ))
        )}
      </section>
    </main>
  )
}
