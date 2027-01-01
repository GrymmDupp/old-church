import { checkOfficeAccess } from '@/lib/data/admin'
import { adminListFeedback } from '@/lib/data/feedback'
import { AdminDenied, DemoBanner } from '../AdminGate'
import FeedbackInbox from './FeedbackInbox'

export const dynamic = 'force-dynamic'

// Owner inbox for community issue / feedback reports (community side only).
export default async function AdminFeedback() {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return <AdminDenied check={admin} />
  const list = await adminListFeedback()
  const items = list?.items ?? []
  const open = items.filter(i => i.status === 'open').length
  return (
    <main style={{ maxWidth: 900, margin: '32px auto', padding: 20, color: 'var(--fg)' }}>
      <a href="/admin" style={{ color: 'var(--accent)' }}>← Owner area</a>
      <h1>Community Feedback {open > 0 && <span style={{ fontSize: 16, verticalAlign: 'middle', background: 'var(--accent)', color: 'var(--btn-fg)', borderRadius: 999, padding: '2px 10px' }}>{open} open</span>}</h1>
      <DemoBanner show={!!list?.demo} />
      <p style={{ color: 'var(--muted)' }}>
        Bugs, typos, missing Compendium entries and general feedback sent by community members from the “Report an issue / Feedback” link.
        Newest first. Mark each report Reviewed or Resolved and keep a private note.
      </p>
      <FeedbackInbox initial={items} />
    </main>
  )
}
