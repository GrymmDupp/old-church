import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getReminderPrefs, saveReminderPrefs } from '@/lib/data/reminders'
import { getPrivacySettings } from '@/lib/data/pagan-features'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const [prefs, privacy] = await Promise.all([getReminderPrefs(), getPrivacySettings()])
  return NextResponse.json({ ok: true, prefs, discreetNotifications: privacy.discreetNotifications })
}

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  }
  const r = await saveReminderPrefs(body)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true, prefs: r.prefs })
}
