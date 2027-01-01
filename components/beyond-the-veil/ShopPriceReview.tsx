import AdminPrivateLinks, { type PrivateLink } from './AdminPrivateLinks'
import { createServiceSupabase } from '@/lib/supabase/server'
import type { BtvProduct } from '@/lib/beyond-the-veil/types'
import { formatPriceCents } from '@/lib/beyond-the-veil/types'
import { btvPhotoSrcSet } from '@/lib/beyond-the-veil/photo-src'
import purpleDoorJson from '@/data/community/purple-door/entries.json'
import { keepPricePendingAction, publishProductWithPriceAction, saveDraftPriceAction, savePublishedPriceAction } from '@/app/admin/shop/publish-actions'

export type ReviewFilter = 'needs-price' | 'drafts' | 'price-pending' | ''

const base = '/beyond-the-veil/admin/shop'
const input = { background: '#1e0c23', color: '#fcf4f3', border: '1px solid rgba(212,164,150,0.6)', borderRadius: 8, padding: '9px 10px', fontSize: 16 }
const button = { background: '#8f5b52', color: '#fcf4f3', border: '1px solid #d4a496', borderRadius: 10, padding: '9px 16px', fontSize: 16, cursor: 'pointer' }

export function isReviewable(p: BtvProduct) {
  return p.status === 'draft' || p.status === 'pending_approval'
}

export function needsPrice(p: BtvProduct) {
  return p.status !== 'archived' && p.priceCents === null
}

export function isPricePending(p: BtvProduct) {
  return p.status !== 'archived' && Boolean(p.pricePending)
}

export function reviewProducts(products: BtvProduct[], filter: ReviewFilter) {
  return products
    .filter(p => filter === 'price-pending' ? isPricePending(p) : filter === 'needs-price' ? needsPrice(p) : isReviewable(p))
    .sort((a, b) => Number(b.photos.length > 0) - Number(a.photos.length > 0))
}

export function ShopReviewFilters({
  products,
  filter,
  review,
  item,
}: {
  products: BtvProduct[]
  filter: ReviewFilter
  review?: string
  item?: string
}) {
  const drafts = products.filter(isReviewable).length
  const unpriced = products.filter(needsPrice).length
  const pending = products.filter(isPricePending).length
  const tabs = [
    { value: '', label: 'All shop admin tools' },
    { value: 'drafts', label: 'Drafts (' + drafts + ')' },
    { value: 'needs-price', label: 'Needs a price (' + unpriced + ')' },
    { value: 'price-pending', label: 'Price pending (' + pending + ')' },
  ]
  const title = products.find(p => p.id === item)?.title ?? 'The item'
  const messages: Record<string, string> = {
    published: title + ' is now published with the price you entered.',
    saved: 'The price for ' + title + ' is saved. The item is still hidden.',
    'price-shown': 'The price for ' + title + ' is saved. Shoppers will now see this price.',
    pending: title + ' now shows Price pending. Any saved price is still kept.',
    invalid: 'Please enter a price greater than $0, using dollars and cents, such as 12.50.',
    error: 'We could not save this item. Please try again.',
    changed: 'This item has already been changed. Please open all shop admin tools to check it.',
  }
  const message = review && Object.prototype.hasOwnProperty.call(messages, review) ? messages[review] : null
  return (
    <div id="price-review" style={{ marginTop: 20, scrollMarginTop: 16 }}>
      <nav aria-label="Filter shop items" style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {tabs.map(t => (
          <a
            key={t.value}
            href={t.value ? base + '?filter=' + t.value + '#price-review' : base}
            aria-current={filter === t.value ? 'page' : undefined}
            style={{
              ...button,
              background: filter === t.value ? '#8f5b52' : '#1e0c23',
              textDecoration: 'none',
              fontFamily: '"Newsreader", Georgia, serif',
            }}
          >
            {t.label}
          </a>
        ))}
      </nav>
      {message && (
        <p role={review === 'published' || review === 'saved' || review === 'price-shown' || review === 'pending' ? 'status' : 'alert'} style={{ margin: '12px 0 0', color: '#fcf4f3' }}>
          {message}
        </p>
      )}
    </div>
  )
}

export function thumb(src: string) {
  const set = btvPhotoSrcSet(src)
  return set ? src.replace(/\.webp$/, '-640.webp') : src
}

export default async function ShopPriceReview({ products, filter, returnTo, review }: { products: BtvProduct[]; filter: ReviewFilter; returnTo?: 'needs-price'; review?: string }) {
  const shown = reviewProducts(products, filter)
  const sb = createServiceSupabase()
  const sources = new Map<string, { source_url: string | null; is_carousel: boolean; original_caption: string | null; original_subtitle: string | null; private_links: PrivateLink[] | null }>()
  const related = new Map<string, string[]>()
  const mergedSources = new Map<string, { product_id: string; merged_into: string; original_caption: string | null; original_subtitle: string | null }[]>()
  if (sb && shown.length) {
    const ids = shown.map(p => p.id)
    const [s, r] = await Promise.all([
      sb.from('btv_product_sources').select('product_id,source_url,is_carousel,original_caption,original_subtitle,private_links').in('product_id', ids),
      sb.from('btv_products').select('id,related_compendium_ids').in('id', ids),
    ])
    for (const row of s.data ?? []) sources.set(String(row.product_id), row)
    const merged = await sb.from('btv_product_sources').select('product_id,merged_into,original_caption,original_subtitle').in('merged_into', ids)
    for (const row of merged.data ?? []) {
      const key = String(row.merged_into)
      mergedSources.set(key, [...(mergedSources.get(key) ?? []), row])
    }
    for (const row of r.data ?? []) related.set(String(row.id), (row.related_compendium_ids as string[] | null) ?? [])
  }
  const entries = (purpleDoorJson as { entries: { id: string; name: string }[] }).entries
  const names = new Map(entries.map(e => [e.id, e.name]))

  return (
    <>
    {review && (
        <p role="status" style={{ margin: '12px 0 0', color: '#fcf4f3' }}>
          {review === 'published' ? 'Published with the price you entered.' : review === 'invalid' ? 'Please enter a price greater than $0, such as 12.50.' : review === 'saved' ? 'The price is saved.' : ''}
        </p>
      )}
      <section aria-labelledby="price-review-title" style={{ marginTop: 22 }}>
      <h2 id="price-review-title" style={{ fontFamily: '"Almendra Display", Georgia, serif', color: '#d4a496', margin: '0 0 8px' }}>
        {filter === 'price-pending' ? 'Items with a price pending' : filter === 'needs-price' ? 'Items that need a price' : 'Draft items'} ({shown.length})
      </h2>
      <p style={{ color: '#dfd0df', marginTop: 0 }}>
{filter === 'price-pending' ? (
          <>Enter a price, or check the price already saved, and choose Save and show price. You can also keep showing “Price pending” for now.</>
        ) : (
          <>Enter a price and choose Publish to show the item in the shop. Draft items stay hidden until you publish them.
          New items start with no quantity recorded. You can add quantities from all shop admin tools.</>
        )}
      </p>
      {shown.length === 0 && <p>There are no items in this list right now.</p>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 440px), 1fr))', gap: 14 }}>
        {shown.map(p => {
          const source = sources.get(p.id)
          const links = (related.get(p.id) ?? []).map(id => names.get(id) ?? id)
          const canPublish = isReviewable(p)
          return (
            <article key={p.id} data-review-product={p.slug} style={{ background: '#2a1531', border: '1px solid rgba(212,164,150,0.35)', borderRadius: 14, padding: 16, minWidth: 0 }}>
              <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                {p.photos[0] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumb(p.photos[0])} alt={p.title} loading="lazy" width={100} height={120} style={{ width: 100, height: 120, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }} />
                )}
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ fontFamily: '"Almendra Display", Georgia, serif', fontSize: 21, margin: '0 0 6px', color: '#fcf4f3' }}>{p.title}</h3>
                  <div style={{ color: '#d4a496', fontSize: 15 }}>
                    {p.category} · {p.status === 'draft' ? 'Draft (hidden)' : p.status === 'pending_approval' ? 'Pending approval' : p.status}
                  </div>
                  <div style={{ color: '#dfd0df', fontSize: 15, marginTop: 4 }}>
                    Sold by {p.maker?.studioName ?? p.shop?.name ?? 'Beyond the Veil'}
                  </div>
                  {p.attributionNote && <div style={{ color: '#dfd0df', fontSize: 15, marginTop: 4 }}>{p.attributionNote}</div>}
                  {p.pricePending && <div style={{ marginTop: 4, color: '#d4a496', fontWeight: 600 }}>Shoppers see: Price pending</div>}
                    {p.priceCents !== null && <div style={{ marginTop: 4 }}>{p.pricePending ? 'Saved price: ' : ''}{formatPriceCents(p.priceCents)}{p.priceNote ? ' · ' + p.priceNote : ''}</div>}
                </div>
              </div>
              {canPublish ? (
                <form action={publishProductWithPriceAction} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 14 }}>
                  <input type="hidden" name="productId" value={p.id} />
                  <input type="hidden" name="reviewFilter" value={filter} />
                  {returnTo === 'needs-price' && <input type="hidden" name="returnTo" value="needs-price" />}
                  <label htmlFor={'review-price-' + p.id}>Price ($)</label>
                  <input
                    id={'review-price-' + p.id}
                    aria-label={'Price for ' + p.title}
                    name="priceDollars"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    required
                    defaultValue={p.priceCents !== null ? (p.priceCents / 100).toFixed(2) : ''}
                    placeholder="0.00"
                    style={{ ...input, width: 100 }}
                  />
                  <button type="submit" style={button}>Publish</button>
                  <button type="submit" formAction={saveDraftPriceAction} style={{ ...button, background: '#1e0c23' }}>Save as draft</button>
                </form>
              ) : p.pricePending ? (
                <form action={savePublishedPriceAction} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 14 }}>
                  <input type="hidden" name="productId" value={p.id} />
                  <input type="hidden" name="reviewFilter" value={filter} />
                  {returnTo === 'needs-price' && <input type="hidden" name="returnTo" value="needs-price" />}
                  <label htmlFor={'review-price-' + p.id}>Price ($)</label>
                  <input
                    id={'review-price-' + p.id}
                    aria-label={'Price for ' + p.title}
                    name="priceDollars"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    required
                    defaultValue={p.priceCents !== null ? (p.priceCents / 100).toFixed(2) : ''}
                    placeholder="0.00"
                    style={{ ...input, width: 100, fontFamily: '"Newsreader", Georgia, serif' }}
                  />
                  <button type="submit" style={{ ...button, fontFamily: '"Newsreader", Georgia, serif' }}>Save and show price</button>
                  <button type="submit" formAction={keepPricePendingAction} formNoValidate style={{ ...button, background: '#1e0c23', fontFamily: '"Newsreader", Georgia, serif' }}>Keep price pending</button>
                </form>
              ) : (
                <p style={{ marginBottom: 0 }}><a href={base + '#shop-house-inventory'} style={{ color: '#d4a496' }}>Edit this item in all shop admin tools</a></p>
              )}
              <details style={{ marginTop: 12, color: '#dfd0df', fontSize: 15 }}>
                <summary style={{ cursor: 'pointer' }}>View description and source</summary>
                {p.story && <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{p.story}</p>}
                {links.length > 0 && <p><strong>Compendium:</strong> {links.join(', ')}</p>}
                {source && (source.original_caption || source.original_subtitle) && (
                  <div>
                    <p style={{ marginBottom: 4 }}><strong>Original caption</strong> (only the shop team can see this)</p>
                    {source.original_subtitle && <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{source.original_subtitle}</p>}
                    {source.original_caption && <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{source.original_caption}</p>}
                  </div>
                )}
                {(mergedSources.get(String(p.id)) ?? []).map(merged => (
                  <div key={merged.product_id}>
                    <p style={{ marginBottom: 4 }}><strong>Original caption from merged item: {products.find(item => item.id === merged.product_id)?.title ?? 'earlier listing'}</strong> (only the shop team can see this)</p>
                    {merged.original_subtitle && <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{merged.original_subtitle}</p>}
                    {merged.original_caption && <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{merged.original_caption}</p>}
                  </div>
                ))}
                <AdminPrivateLinks links={source?.private_links ?? []} />
                {source?.source_url && (
                  <p>
                    <a href={source.source_url} target="_blank" rel="noopener noreferrer" style={{ color: '#d4a496' }}>{/^https?:\/\/(?:www\.|m\.)?facebook\.com(?:\/|$)/i.test(source.source_url) ? 'Original Facebook post' : 'Original source'}</a>
                    {' '}(only shop admins can see this link)
                    {source.is_carousel && <span><br />This post has several photos. Please add the full-size originals when you have them.</span>}
                  </p>
                )}
              </details>
            </article>
          )
        })}
      </div>
    </section>
    </>
  )
}
