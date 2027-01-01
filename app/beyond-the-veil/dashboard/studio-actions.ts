'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createServiceSupabase } from '@/lib/supabase/server'
import { getBtvViewerContext } from '@/lib/data/beyond-the-veil'

export async function dismissMakerWelcomeAction(): Promise<boolean> {
  const viewer = await getBtvViewerContext()
  if (!viewer.maker) return false
  const sb = createServiceSupabase()
  if (!sb) return false
  const { error } = await sb.from('btv_makers').update({ welcome_dismissed: true }).eq('id', viewer.maker.id)
  if (error) return false
  revalidatePath('/beyond-the-veil/dashboard')
  return true
}

export async function setPieceVisibilityAction(form: FormData) {
  const viewer = await getBtvViewerContext()
  if (!viewer.maker || viewer.maker.approvalStatus !== 'approved') redirect('/beyond-the-veil/dashboard')
  const productId = String(form.get('productId') ?? '')
  const show = String(form.get('show') ?? '') === 'yes'
  const sb = createServiceSupabase()
  if (sb && productId) {
    await sb
      .from('btv_products')
      .update({
        status: show ? 'published' : 'draft',
        approved_at: show ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', productId)
      .eq('maker_id', viewer.maker.id)
  }
  revalidatePath('/beyond-the-veil/dashboard/pieces')
  revalidatePath('/beyond-the-veil')
  redirect('/beyond-the-veil/dashboard/pieces')
}

export async function savePieceEditAction(form: FormData) {
  const viewer = await getBtvViewerContext()
  if (!viewer.maker || !viewer.userId || viewer.maker.approvalStatus !== 'approved') redirect('/beyond-the-veil/dashboard')
  const sb = createServiceSupabase()
  const productId = String(form.get('productId') ?? '')
  if (!sb || !productId) redirect('/beyond-the-veil/dashboard/pieces')
  const { data: existing } = await sb.from('btv_products').select('id, photos').eq('id', productId).eq('maker_id', viewer.maker.id).maybeSingle()
  if (!existing) redirect('/beyond-the-veil/dashboard/pieces')

  const title = String(form.get('title') ?? '').trim().slice(0, 160)
  const priceDollars = String(form.get('priceDollars') ?? '').trim()
  const parsed = priceDollars ? Math.round(Number(priceDollars) * 100) : null
  const priceCents = parsed !== null && Number.isFinite(parsed) && parsed >= 0 ? parsed : null
  const { uploadBtvPhoto } = await import('@/lib/beyond-the-veil/photos')
  const current = Array.isArray(existing.photos) ? existing.photos.map(String) : []
  const added: string[] = []
  for (const file of form.getAll('photos').slice(0, 6)) {
    const uploaded = await uploadBtvPhoto(sb, viewer.userId, file, 'product')
    if (uploaded.ok && uploaded.url) added.push(uploaded.url)
  }
  await sb.from('btv_products').update({
    title: title.length >= 2 ? title : undefined,
    category: String(form.get('category') ?? '').trim().slice(0, 60) || undefined,
    story: String(form.get('story') ?? '').trim().slice(0, 3000) || null,
    price_cents: priceCents,
    price_pending: priceCents === null,
    photos: [...added, ...current].slice(0, 6),
    updated_at: new Date().toISOString(),
  }).eq('id', productId).eq('maker_id', viewer.maker.id)
  revalidatePath('/beyond-the-veil/dashboard/pieces')
  revalidatePath('/beyond-the-veil')
  redirect('/beyond-the-veil/dashboard/pieces')
}
