import { NextResponse, type NextRequest } from 'next/server'
import { checkOfficeAccess } from '@/lib/data/admin'
import { createServerSupabase } from '@/lib/supabase/server'
import { loadOfficeFundraisersSuite, buildFundraiserSlug } from '@/lib/data/fundraisers'

export const dynamic = 'force-dynamic'

export async function GET() {
  const suite = await loadOfficeFundraisersSuite()
  if (!suite) return NextResponse.json({ ok: false, message: 'Office access required.' }, { status: 403 })
  return NextResponse.json({ ok: true, ...suite }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(req: NextRequest) {
  const office = await checkOfficeAccess()
  if (!office.ok) {
    return NextResponse.json({ ok: false, message: 'Office access required.' }, { status: office.reason === 'signed_out' ? 401 : 403 })
  }
  const sb = createServerSupabase()!

  const ct = req.headers.get('content-type') ?? ''
  let name = ''
  let description = ''
  let programId: string | null = null
  let beneficiary = 'The Old Church With The Purple Door'
  let goalCents: number | null = null
  let startDate: string | null = null
  let cutoffDate: string | null = null
  let eventDate: string | null = null
  let status: 'draft' | 'live' | 'closed' = 'draft'
  let pickupEnabled = true
  let pickupDetails = 'Free pickup at The Old Church with the Purple Door, 101 Main St, Horton, MI.'
  let shippingEnabled = false
  let shippingFlatCents = 0
  let guildCharityId: string | null = null
  let imageUrl: string | null = null

  if (ct.includes('multipart/form-data')) {
    const fd = await req.formData()
    name = String(fd.get('name') ?? '').trim()
    description = String(fd.get('description') ?? '').trim()
    programId = String(fd.get('programId') ?? '').trim() || null
    beneficiary = String(fd.get('beneficiary') ?? '').trim() || beneficiary
    const goalDollars = String(fd.get('goalDollars') ?? '').trim()
    goalCents = goalDollars ? Math.max(0, Math.round(Number(goalDollars) * 100)) : null
    startDate = String(fd.get('startDate') ?? '').trim() || null
    cutoffDate = String(fd.get('cutoffDate') ?? '').trim() || null
    eventDate = String(fd.get('eventDate') ?? '').trim() || null
    const st = String(fd.get('status') ?? 'draft')
    status = st === 'live' || st === 'closed' ? st : 'draft'
    pickupEnabled = fd.get('pickupEnabled') !== 'false'
    pickupDetails = String(fd.get('pickupDetails') ?? pickupDetails).trim()
    shippingEnabled = fd.get('shippingEnabled') === 'true'
    const shipDollars = String(fd.get('shippingFlatDollars') ?? '0').trim()
    shippingFlatCents = shipDollars ? Math.max(0, Math.round(Number(shipDollars) * 100)) : 0
    guildCharityId = String(fd.get('guildCharityId') ?? '').trim() || null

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
      if (upErr) {
        return NextResponse.json({ ok: false, message: 'Image upload failed: ' + upErr.message }, { status: 400 })
      }
      const { data: pub } = sb.storage.from('fundraiser-images').getPublicUrl(path)
      imageUrl = pub.publicUrl
    }
  } else {
    const b = await req.json().catch(() => null)
    if (!b || typeof b !== 'object') return NextResponse.json({ ok: false, message: 'Invalid request.' }, { status: 400 })
    name = String(b.name ?? '').trim()
    description = String(b.description ?? '').trim()
    programId = b.programId ? String(b.programId).trim() : null
    beneficiary = b.beneficiary ? String(b.beneficiary).trim() : beneficiary
    goalCents = b.goalDollars !== undefined && b.goalDollars !== '' && b.goalDollars !== null
      ? Math.max(0, Math.round(Number(b.goalDollars) * 100))
      : null
    startDate = b.startDate ? String(b.startDate).trim() : null
    cutoffDate = b.cutoffDate ? String(b.cutoffDate).trim() : null
    eventDate = b.eventDate ? String(b.eventDate).trim() : null
    status = b.status === 'live' || b.status === 'closed' ? b.status : 'draft'
    pickupEnabled = b.pickupEnabled !== false
    pickupDetails = b.pickupDetails !== undefined ? String(b.pickupDetails).trim() : pickupDetails
    shippingEnabled = Boolean(b.shippingEnabled)
    shippingFlatCents = b.shippingFlatDollars ? Math.max(0, Math.round(Number(b.shippingFlatDollars) * 100)) : 0
    guildCharityId = b.guildCharityId ? String(b.guildCharityId).trim() : null
    imageUrl = b.imageUrl ? String(b.imageUrl).trim() : null
  }

  if (name.length < 2) {
    return NextResponse.json({ ok: false, message: 'Please enter a fundraiser name.' }, { status: 400 })
  }

  const { data, error } = await sb
    .from('fundraisers')
    .insert({
      slug: buildFundraiserSlug(name),
      program_id: programId,
      name,
      description,
      beneficiary,
      goal_cents: Number.isFinite(goalCents) ? goalCents : null,
      image_url: imageUrl,
      start_date: startDate,
      cutoff_date: cutoffDate,
      event_date: eventDate,
      status,
      pickup_enabled: pickupEnabled,
      pickup_details: pickupDetails,
      shipping_enabled: shippingEnabled,
      shipping_flat_cents: Number.isFinite(shippingFlatCents) ? shippingFlatCents : 0,
      guild_charity_id: guildCharityId,
      created_by: office.userId,
    })
    .select('id')
    .single()

  if (error || !data) {
    return NextResponse.json({ ok: false, message: error?.message || 'Could not create fundraiser.' }, { status: 400 })
  }
  return NextResponse.json({ ok: true, id: (data as { id: string }).id })
}
