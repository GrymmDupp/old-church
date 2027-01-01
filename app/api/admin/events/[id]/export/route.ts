import { NextResponse, type NextRequest } from 'next/server'
import { checkOfficeAccess } from '@/lib/data/admin'
import { getOfficeEventDetail } from '@/lib/data/office-events'

export const dynamic = 'force-dynamic'

function csvCell(val: string | number | boolean | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val)
  // Prevent CSV spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s
  if (/[",\n\r]/.test(safe)) return '"' + safe.replace(/"/g, '""') + '"'
  return safe
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return NextResponse.json({ ok: false, message: 'Admin access required.' }, { status: admin.reason === 'signed_out' ? 401 : 403 })

  const { event, attendees } = await getOfficeEventDetail(params.id)
  if (!event) return NextResponse.json({ ok: false, message: 'Event not found.' }, { status: 404 })

  const header = ['Name', 'Email', 'Status', 'Guests', 'Note', 'Dietary', 'Accessibility', 'Checked In', 'RSVP Date']
  const rows = attendees.map(a => [
    a.displayName,
    a.email ?? '',
    a.status === 'interested' ? 'maybe' : a.status,
    a.guestCount,
    a.note ?? '',
    a.dietaryNote ?? '',
    a.accessibilityNote ?? '',
    a.checkedInAt ? 'Yes (' + a.checkedInAt + ')' : 'No',
    a.updatedAt,
  ])
  const csv = [header, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n')
  const safeSlug = event.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'gathering'

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${safeSlug}-attendees.csv"`,
      'Cache-Control': 'no-store, private',
    },
  })
}
