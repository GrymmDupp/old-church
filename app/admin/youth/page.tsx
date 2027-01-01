import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { listMinorAccountsForOffice } from '@/lib/data/teen-seekers'
import YouthGuardiansClient from '@/components/admin/YouthGuardiansClient'

export const dynamic = 'force-dynamic'

export default async function AdminYouthPage() {
  const session = await getSession()
  if (!session || (session.role !== 'admin' && session.role !== 'steward')) {
    redirect('/admin')
  }
  const rows = await listMinorAccountsForOffice()

  return (
    <main style={{ maxWidth: 880, margin: '0 auto', padding: '28px 18px', fontFamily: "'Newsreader', Georgia, serif" }}>
      <p style={{ margin: '0 0 8px' }}>
        <a href="/admin" style={{ color: '#d4a496' }}>← Back to Office</a> ·{' '}
        <a href="/community/guilds/teen-seekers" style={{ color: '#d4a496' }}>Open Teen Seekers space →</a>
      </p>
      <h1 style={{ fontFamily: "'Almendra Display', Georgia, serif", fontSize: 34, fontWeight: 400, margin: '0 0 10px' }}>
        Teen Seekers &amp; Guardian Confirmations
      </h1>
      <p style={{ margin: '0 0 20px', opacity: 0.9, lineHeight: 1.55 }}>
        When a teen ages 14–17 signs up, their account stays paused until their parent or guardian confirms. Because automated email sending is not connected yet, you can copy their confirmation link to send to the guardian, or confirm them directly once you have spoken with their grown-up.
      </p>
      <YouthGuardiansClient initialRows={rows} />
    </main>
  )
}
