import { listLiveFundraisersForCommunity } from '@/lib/data/fundraisers'
import FundraisersCommunityClient from '@/components/community/FundraisersCommunityClient'

export const dynamic = 'force-dynamic'

export default async function CommunityFundraisersPage() {
  const data = await listLiveFundraisersForCommunity()

  return (
    <main className="codex-main" style={{ maxWidth: 960, margin: '0 auto', padding: '24px 18px 80px' }}>
      <h1 style={{ marginTop: 0, marginBottom: 6 }}>Community Fundraisers</h1>
      <p style={{ color: 'var(--muted)', marginTop: 0, fontSize: 16 }}>
        Join us in supporting The Old Church With The Purple Door and our guilds through these community fundraisers.
      </p>
      <FundraisersCommunityClient
        fundraisers={data.fundraisers}
        initialOrders={data.myOrders}
        paymentsConnected={data.paymentsConnected}
        defaultName={data.viewerName}
        defaultEmail={data.viewerEmail}
      />
    </main>
  )
}
