import { NextRequest, NextResponse } from 'next/server'
import { saveLessonProgress } from '@/lib/data/guild-progression'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json()
    const res = await saveLessonProgress({
      guildId: params.id,
      lessonId: String(body.lessonId || ''),
      reflectionText: typeof body.reflectionText === 'string' ? body.reflectionText : undefined,
      answers: body.answers && typeof body.answers === 'object' ? body.answers : undefined,
      markComplete: Boolean(body.markComplete),
    })
    return NextResponse.json(res, { status: res.ok ? 200 : 400 })
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'Invalid request' }, { status: 400 })
  }
}
