import { NextResponse, type NextRequest } from 'next/server'
import { exportIssueZip } from '@/lib/data/ezine'
import { isStage, type EzineStage } from '@/lib/ezine/shared'

export const dynamic = 'force-dynamic'

// .zip issue bundle for editors / owner. ?issue=<id>&stages=final_approved,published&ids=a,b
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams
  const issue = q.get('issue')
  const stages = (q.get('stages') ?? 'final_approved').split(',').filter(isStage) as EzineStage[]
  const ids = (q.get('ids') ?? '').split(',').filter(Boolean)
  const r = await exportIssueZip({ issueId: issue && issue !== 'all' ? issue : null, stages, ids })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return new NextResponse(r.bytes as BodyInit, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': 'attachment; filename="' + r.filename.replace(/"/g, '') + '"',
      'Cache-Control': 'no-store',
    },
  })
}
