import { redirect } from 'next/navigation'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from '@/lib/data/source'
import { BETA_WELCOME_META_KEY } from '@/lib/community/beta-welcome'
import BetaWelcomeEntrance from '@/components/community/BetaWelcomeEntrance'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Welcome · The Purple Door Compendium',
}

// Interactive "Walk Up -> Knock -> Enter" Beta Welcome. New community members land here on their first
// login (via /auth/continue). Members can revisit it any time, and the owner can preview it any time.
export default async function BetaWelcomePage({ searchParams }: { searchParams?: { revisit?: string } }) {
  const v = await getViewer()
  if (v.kind === 'signed_out') redirect('/login')
  if (!canUseCodex(v)) redirect('/community')

  let serverSeen = false
  if (dataSource() === 'supabase') {
    const sb = createServerSupabase()
    const user = sb ? (await sb.auth.getUser()).data.user : null
    serverSeen = user?.user_metadata?.[BETA_WELCOME_META_KEY] === true
  }
  const revisit = searchParams?.revisit === '1' || v.kind === 'demo' || (v.kind === 'member' && v.role === 'admin')

  return <BetaWelcomeEntrance serverSeen={serverSeen} revisit={revisit} />
}
