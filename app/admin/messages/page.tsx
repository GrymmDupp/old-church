import { checkOfficeAccess } from '@/lib/data/admin'
import { AdminDenied } from '../AdminGate'
import { listOfficeThreads, getOfficeThreadMessages } from '@/lib/data/office-messages'
import OfficeMessagesClient from '@/components/admin/OfficeMessagesClient'

export const dynamic = 'force-dynamic'

export default async function AdminMessagesPage() {
  const office = await checkOfficeAccess()
  if (!office.ok) return <AdminDenied check={office} />

  const threads = await listOfficeThreads()
  const initialThreadId = threads[0]?.id ?? null
  const initialMsgs = initialThreadId ? await getOfficeThreadMessages(initialThreadId) : null

  return (
    <main className="container" style={{ maxWidth: 960, paddingBottom: 60 }}>
      <p style={{ marginTop: 0 }}>
        <a href="/admin" style={{ color: 'var(--accent)' }}>← Back to {office.role === 'steward' ? 'Steward Office' : 'Owner Office'}</a>
      </p>
      <h1 style={{ marginBottom: 6 }}>Office Messages</h1>
      <p style={{ color: 'var(--muted)', marginTop: 0 }}>
        Private 1:1 messages between Grymm &amp; Gussy&apos;s Office and the Steward Office. Never shown in Community Chat.
      </p>
      <OfficeMessagesClient
        role={office.role}
        initialThreads={threads}
        initialThreadId={initialThreadId}
        initialMessages={initialMsgs && initialMsgs.ok ? initialMsgs.messages : []}
      />
    </main>
  )
}
