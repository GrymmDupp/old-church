import { checkOfficeAccess } from '@/lib/data/admin'
import { AdminDenied } from '../AdminGate'
import { loadOfficeFundraisersSuite } from '@/lib/data/fundraisers'
import FundraisersOfficeClient from '@/components/admin/FundraisersOfficeClient'

export const dynamic = 'force-dynamic'

export default async function AdminFundraisersPage() {
  const office = await checkOfficeAccess()
  if (!office.ok) return <AdminDenied check={office} />

  const suite = await loadOfficeFundraisersSuite()
  return (
    <main className="container" style={{ maxWidth: 1080, paddingBottom: 64 }}>
      <p style={{ marginTop: 0 }}>
        <a href="/admin" style={{ color: 'var(--accent)' }}>← Back to {office.role === 'steward' ? 'Steward Office' : 'Owner Office'}</a>
      </p>
      <h1 style={{ marginBottom: 6 }}>Fundraisers</h1>
      <p style={{ color: 'var(--muted)', marginTop: 0 }}>
        Create and run community fundraisers, add items, set pickup or shipping, manage orders, and track Guild charities &amp; future ideas.
      </p>
      <FundraisersOfficeClient
        initialFundraisers={suite?.fundraisers ?? []}
        initialGuildCharities={suite?.guildCharities ?? []}
        initialFutureIdeas={suite?.futureIdeas ?? []}
        paymentsConnected={suite?.paymentsConnected ?? false}
      />
    </main>
  )
}
