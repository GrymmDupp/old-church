import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import {
  createSanctuaryProject,
  listSanctuaryProjects,
  type ProjectInput,
} from '@/lib/data/sanctuary-projects'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const data = await listSanctuaryProjects()
  return NextResponse.json({ ok: true, ...data })
}

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  }
  const res = await createSanctuaryProject(body as ProjectInput)
  if (!res.ok) return NextResponse.json({ ok: false, message: res.message }, { status: 400 })
  return NextResponse.json({ ok: true, project: res.project }, { status: 201 })
}
