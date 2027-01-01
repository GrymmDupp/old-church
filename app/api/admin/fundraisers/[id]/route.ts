import { NextResponse, type NextRequest } from 'next/server'
import { checkOfficeAccess } from '@/lib/data/admin'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function PATCH(req: NextRequest, ctx: { params: { id: string } }) {
  const office = await checkOfficeAccess()
  if (!office.ok) {
    return NextResponse.json({ ok: false, message: 'Office access required.' }, { status: office.reason === 'signed_out' ? 401 : 403 })
  }
  const sb = createServerSupabase()!
  const ct = req.headers.get('content-type') ?? ''
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() }

  if (ct.includes('multipart/form-data')) {
    const fd = await req.formData()
    const str = (k: string) => (fd.has(k) ? String(fd.get(k) ?? '').trim() : undefined)
    if (str('name') !== undefined) update.name = str('name')
    if (str('description') !== undefined) update.description = str('description')
    if (str('programId') !== undefined) update.program_id = str('programId') || null
    if (str('beneficiary') !== undefined) update.beneficiary = str('beneficiary') || 'The Old Church With The Purple Door'
    if (str('goalDollars') !== undefined) {
      const g = str('goalDollars')
      update.goal_cents = g ? Math.max(0, Math.round(Number(g) * 100)) : null
    }
    if (str('startDate') !== undefined) update.start_date = str('startDate') || null
    if (str('cutoffDate') !== undefined) update.cutoff_date = str('cutoffDate') || null
    if (str('eventDate') !== undefined) update.event_date = str('eventDate') || null
    if (str('status') !== undefined && ['draft', 'live', 'closed'].includes(str('status')!)) update.status = str('status')
    if (fd.has('pickupEnabled')) update.pickup_enabled = fd.get('pickupEnabled') !== 'false'
    if (str('pickupDetails') !== undefined) update.pickup_details = str('pickupDetails')
    if (fd.has('shippingEnabled')) update.shipping_enabled = fd.get('shippingEnabled') === 'true'
    if (str('shippingFlatDollars') !== undefined) {
      const s = str('shippingFlatDollars')
      update.shipping_flat_cents = s ? Math.max(0, Math.round(Number(s) * 100)) : 0
    }
    if (str('guildCharityId') !== undefined) update.guild_charity_id = str('guildCharityId') || null
    const imgFile = fd.get('image')
    if (imgFile && typeof imgFile === 'object' && 'arrayBuffer' in imgFile && imgFile.size > 0) {
      const safe = (imgFile.name || 'cover.jpg').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 80)
      const path = `covers/${crypto.randomUUID()}-${safe}`
      const { error: upErr } = await sb.storage
        .from('fundraiser-images')
        .upload(path, Buffer.from(await imgFile.arrayBuffer()), {
          contentType: imgFile.type || 'image/jpeg',
          upsert: false,
        })
      if (upErr) return NextResponse.json({ ok: false, message: 'Image upload failed: ' + upErr.message }, { status: 400 })
      const { data: pub } = sb.storage.from('fundraiser-images').getPublicUrl(path)
      update.image_url = pub.publicUrl
    }
  } else {
    const b = await req.json().catch(() => null)
    if (!b || typeof b !== 'object') return NextResponse.json({ ok: false, message: 'Invalid request.' }, { status: 400 })
    if (b.name !== undefined) update.name = String(b.name).trim()
    if (b.description !== undefined) update.description = String(b.description).trim()
    if (b.programId !== undefined) update.program_id = b.programId ? String(b.programId).trim() : null
    if (b.beneficiary !== undefined) update.beneficiary = String(b.beneficiary).trim() || 'The Old Church With The Purple Door'
    if (b.goalDollars !== undefined) update.goal_cents = b.goalDollars !== '' && b.goalDollars !== null ? Math.max(0, Math.round(Number(b.goalDollars) * 100)) : null
    if (b.startDate !== undefined) update.start_date = b.startDate || null
    if (b.cutoffDate !== undefined) update.cutoff_date = b.cutoffDate || null
    if (b.eventDate !== undefined) update.event_date = b.eventDate || null
    if (b.status !== undefined && ['draft', 'live', 'closed'].includes(String(b.status))) update.status = b.status
    if (b.pickupEnabled !== undefined) update.pickup_enabled = Boolean(b.pickupEnabled)
    if (b.pickupDetails !== undefined) update.pickup_details = String(b.pickupDetails).trim()
    if (b.shippingEnabled !== undefined) update.shipping_enabled = Boolean(b.shippingEnabled)
    if (b.shippingFlatDollars !== undefined) update.shipping_flat_cents = Math.max(0, Math.round(Number(b.shippingFlatDollars || 0) * 100))
    if (b.guildCharityId !== undefined) update.guild_charity_id = b.guildCharityId || null
  }

  const { error } = await sb.from('fundraisers').update(update).eq('id', ctx.params.id)
  if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: NextRequest, ctx: { params: { id: string } }) {
  const office = await checkOfficeAccess()
  if (!office.ok) {
    return NextResponse.json({ ok: false, message: 'Office access required.' }, { status: office.reason === 'signed_out' ? 401 : 403 })
  }
  const sb = createServerSupabase()!
  const { error } = await sb.from('fundraisers').delete().eq('id', ctx.params.id)
  if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
