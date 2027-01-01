import { checkAdmin } from '@/lib/data/admin'
import { listForReview } from '@/lib/data/ezine'
import { AdminDenied, DemoBanner } from '../AdminGate'
import EzineBoard from '@/components/admin/EzineBoard'

export const dynamic = 'force-dynamic'

// Owner dashboard for Purple Door eZine submissions (community side only).
export default async function AdminEzine() {
  const admin = await checkAdmin()
  if (!admin.ok) return <AdminDenied check={admin} />
  const data = await listForReview()
  return (
    <main style={{ maxWidth: 1100, margin: '32px auto', padding: 20, color: 'var(--fg)' }}>
      <a href="/admin" style={{ color: 'var(--accent)' }}>← Owner area</a>
      <h1>eZine Editor Dashboard</h1>
      <DemoBanner show={!!data?.demo} />
      <p style={{ color: 'var(--muted)' }}>
        Pitches, articles and artwork sent from the community contributor desk. Claim pieces, move them through the Drive stages
        (01_Submissions &amp; Pitches → 02_In Review &amp; Editing → 03_Final Approved Content → Published, plus Held for Future Issue and 04_Archive),
        leave notes, download files, and export an issue as a .zip for layout.
      </p>
      {data
        ? <EzineBoard initial={data.submissions} issues={data.issues} files={data.files} notes={data.notes} demo={data.demo} />
        : <p>Editor access required.</p>}
    </main>
  )
}
