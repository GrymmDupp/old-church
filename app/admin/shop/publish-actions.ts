'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createServiceSupabase } from '@/lib/supabase/server'
import { getBtvViewerContext } from '@/lib/data/beyond-the-veil'

async function savePrice(form: FormData, publish: boolean): Promise<void> {
  const filter = String(form.get('reviewFilter') ?? '')
  const params = new URLSearchParams()
  if (filter === 'needs-price' || filter === 'drafts' || filter === 'price-pending') params.set('filter', filter)
  const productId = String(form.get('productId') ?? '')

  const finish = (result: string): never => {
    params.set('review', result)
    params.set('item', productId)
    if (String(form.get('returnTo') ?? '') === 'needs-price') {
      return redirect('/beyond-the-veil/admin/needs-price?review=' + encodeURIComponent(result) + '&item=' + encodeURIComponent(productId))
    }
    return redirect('/beyond-the-veil/admin/shop?' + params.toString() + '#price-review')
  }

  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.isShopAdmin || !viewer.userId) {
    redirect('/beyond-the-veil/admin/shop')
    return
  }
  const sb = createServiceSupabase()
  if (!sb) return finish('error')

  const raw = String(form.get('priceDollars') ?? '').trim().replace(/^\$/, '')
  if (!productId || !/^\d{1,7}(\.\d{1,2})?$/.test(raw)) return finish('invalid')
  const [whole, fraction = ''] = raw.split('.')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 2147483647) return finish('invalid')

  const quantities: { online_qty?: number; instore_qty?: number } = {}
  if (publish && form.get('includeQuantities') === '1') {
    for (const [field, column] of [['onlineQty', 'online_qty'], ['instoreQty', 'instore_qty']] as const) {
      const value = String(form.get(field) ?? '').trim()
      if (!/^\d{1,9}$/.test(value)) return finish('error')
      quantities[column] = Number(value)
    }
  }

  const now = new Date().toISOString()
  // Publishing and saving the price happen together. Do not republish an item
  // that another shop admin has already changed, and leave stock quantities alone.
  const { data, error } = await sb
    .from('btv_products')
    .update(publish
      ? { ...quantities, price_cents: cents, price_pending: false, status: 'published', approved_by: viewer.userId, approved_at: now, updated_at: now }
      : { price_cents: cents, price_pending: false, updated_at: now })
    .eq('id', productId)
    .in('status', ['draft', 'pending_approval'])
    .select('id, slug')
    .maybeSingle()

  if (error) return finish('error')
  if (!data) {
    // An existing published listing without a price can still receive a price,
    // but a hidden-draft action must not change an archived item.
    return finish('changed')
  }

  revalidatePath('/admin/shop')
  revalidatePath('/beyond-the-veil/admin/shop')
  revalidatePath('/beyond-the-veil')
  revalidatePath('/beyond-the-veil/p/' + String(data.slug))
  revalidatePath('/sitemap.xml')
  return finish(publish ? 'published' : 'saved')
}

export async function publishProductWithPriceAction(form: FormData): Promise<void> {
  await savePrice(form, true)
}

export async function saveDraftPriceAction(form: FormData): Promise<void> {
  await savePrice(form, false)
}

export async function savePublishedPriceAction(form: FormData): Promise<void> {
  await updateVisiblePrice(form, false)
}

export async function keepPricePendingAction(form: FormData): Promise<void> {
  await updateVisiblePrice(form, true)
}

async function updateVisiblePrice(form: FormData, keepPending: boolean): Promise<void> {
  const filter = String(form.get('reviewFilter') ?? '')
  const params = new URLSearchParams()
  if (filter === 'needs-price' || filter === 'drafts' || filter === 'price-pending') params.set('filter', filter)
  const productId = String(form.get('productId') ?? '')
  const finish = (result: string): never => {
    params.set('review', result)
    params.set('item', productId)
    if (String(form.get('returnTo') ?? '') === 'needs-price') {
      return redirect('/beyond-the-veil/admin/needs-price?review=' + encodeURIComponent(result) + '&item=' + encodeURIComponent(productId))
    }
    return redirect('/beyond-the-veil/admin/shop?' + params.toString() + '#price-review')
  }
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.isShopAdmin || !viewer.userId) {
    redirect('/beyond-the-veil/admin/shop')
    return
  }
  const sb = createServiceSupabase()
  if (!sb) return finish('error')
  if (!productId) return finish('error')

  const raw = String(form.get('priceDollars') ?? '').trim().replace(/^\$/, '')
  const update: { price_pending: boolean; updated_at: string; price_cents?: number } = {
    price_pending: keepPending,
    updated_at: new Date().toISOString(),
  }
  if (raw || !keepPending) {
    if (!/^\d{1,7}(\.\d{1,2})?$/.test(raw)) return finish('invalid')
    const [whole, fraction = ''] = raw.split('.')
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
    if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 2147483647) return finish('invalid')
    // Keeping the label pending without changing the field preserves any saved price.
    update.price_cents = cents
  }

  const { data, error } = await sb
    .from('btv_products')
    .update(update)
    .eq('id', productId)
    .neq('status', 'archived')
    .select('id, slug')
    .maybeSingle()
  if (error) return finish('error')
  if (!data) return finish('changed')

  revalidatePath('/admin/shop')
  revalidatePath('/beyond-the-veil/admin/shop')
  revalidatePath('/beyond-the-veil')
  revalidatePath('/beyond-the-veil/p/' + String(data.slug))
  return finish(keepPending ? 'pending' : 'price-shown')
}
