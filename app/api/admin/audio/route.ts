import { NextResponse, type NextRequest } from 'next/server'
import {
  listAudioPractices,
  createAudioPracticeAdmin,
  updateAudioPracticeAdmin,
  deleteAudioPracticeAdmin,
} from '@/lib/data/audio-practices'
import type { AudioPracticeKind, NarratorRole, SabbatKey } from '@/lib/community/audio-practices'

export const dynamic = 'force-dynamic'

export async function GET() {
  const items = await listAudioPractices({ includeDraftsForAdmin: true })
  return NextResponse.json({ ok: true, items })
}

export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null)
  if (!form) return NextResponse.json({ ok: false, message: 'Expected multipart form data.' }, { status: 400 })
  const file = form.get('file')
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ ok: false, message: 'Choose an audio file to upload.' }, { status: 400 })
  }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const durationRaw = Number(form.get('durationSec') ?? 0)
  const tagsRaw = String(form.get('tags') ?? '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)

  const r = await createAudioPracticeAdmin({
    bytes,
    originalName: file.name || 'practice.mp3',
    title: String(form.get('title') ?? ''),
    kind: (String(form.get('kind') ?? 'meditation') as AudioPracticeKind),
    narratorName: String(form.get('narratorName') ?? ''),
    narratorRole: (String(form.get('narratorRole') ?? '') || null) as NarratorRole | null,
    recordedByHuman: form.get('recordedByHuman') === 'true' || form.get('recordedByHuman') === 'on',
    voicePrimary: form.get('voicePrimary') !== 'false',
    guildId: String(form.get('guildId') ?? '').trim() || null,
    sabbat: (String(form.get('sabbat') ?? '').trim() || null) as SabbatKey | null,
    description: String(form.get('description') ?? ''),
    transcript: String(form.get('transcript') ?? ''),
    culturalCareNotice: String(form.get('culturalCareNotice') ?? ''),
    musicCredit: String(form.get('musicCredit') ?? ''),
    consentNote: String(form.get('consentNote') ?? ''),
    durationSec: durationRaw > 0 ? Math.round(durationRaw) : null,
    tags: tagsRaw,
    published: form.get('published') === 'true' || form.get('published') === 'on',
  })

  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true, item: r.item }, { status: 201 })
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const id = String(body?.id ?? '').trim()
  if (!id) return NextResponse.json({ ok: false, message: 'Missing id.' }, { status: 400 })
  const r = await updateAudioPracticeAdmin(id, {
    published: typeof body?.published === 'boolean' ? body.published : undefined,
    title: typeof body?.title === 'string' ? body.title : undefined,
    description: typeof body?.description === 'string' ? body.description : undefined,
    transcript: typeof body?.transcript === 'string' ? body.transcript : undefined,
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id')?.trim() || ''
  if (!id) return NextResponse.json({ ok: false, message: 'Missing id.' }, { status: 400 })
  const r = await deleteAudioPracticeAdmin(id)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true })
}
