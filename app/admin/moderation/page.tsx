import { redirect } from 'next/navigation'
import { getViewer } from '@/lib/data/community'
import { adminListFlags } from '@/lib/data/social'
import ModerationInboxClient from '@/components/admin/ModerationInboxClient'

export const dynamic = 'force-dynamic'

export default async function AdminModerationPage() {
  const v = await getViewer()
  if (v.kind !== 'member' || v.role !== 'admin') redirect('/login')
  const flags = await adminListFlags('all')

  return (
    <main className="container">
      <p style={{ margin: '0 0 8px' }}>
        <a href="/admin">← Back to Office</a>
      </p>
      <h1 style={{ margin: '0 0 6px' }}>Civility &amp; Flagged Content</h1>
      <p style={{ color: 'var(--muted)', margin: '0 0 20px' }}>
        Members post freely right away — no pre-approval queues. This inbox only holds flags filed for verbal abuse, bullying, harassment, threats, spam, or safety concerns.
      </p>
      <ModerationInboxClient initialFlags={flags} />
    </main>
  )
}
