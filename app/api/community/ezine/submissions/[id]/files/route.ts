import { NextResponse, type NextRequest } from 'next/server'
import { uploadSubmissionFile } from '@/lib/data/ezine'

export const dynamic = 'force-dynamic'

// Multipart upload of a manuscript / image / attachment into the private ezine-submissions bucket.
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  let form: FormData
  try { form = await request.formData() } catch { return NextResponse.json({ ok: false, message: 'Invalid upload.' }, { status: 400 }) }
  const file = form.get('file')
  if (!(file instanceof File)) return NextResponse.json({ ok: false, message: 'Please choose a file.' }, { status: 400 })
  const r = await uploadSubmissionFile(params.id, file, {
    kind: form.get('kind') ?? undefined, caption: form.get('caption') ?? undefined, credit: form.get('credit') ?? undefined,
    revision: form.get('revision') === 'true', editorSide: form.get('editorSide') === 'true',
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true, file: r.file, demo: r.demo })
}
