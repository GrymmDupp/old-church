import { page, H1, muted, link } from '@/components/community/ui'
import EzineBoard from '@/components/admin/EzineBoard'
import { getEzineActor, listForReview } from '@/lib/data/ezine'

export const dynamic = 'force-dynamic'

// Editor board for designated eZine editors (community members listed as editors in ezine_roles).
export default async function CommunityEditorBoard() {
  const actor = await getEzineActor()
  const data = actor.kind === 'demo' || (actor.kind === 'user' && actor.isEditor && !actor.isAdmin) ? await listForReview() : null
  return (
    <main style={page}>
      <p style={muted}><a href="/community/library/submit" style={link}>← Contributor desk</a></p>
      <H1>eZine editor board</H1>
      {!data ? <p>This board is for designated eZine editors.</p> : (
        <>
          {data.demo && <p style={muted}>Demo mode: sample pieces are shown and changes reset when the server restarts.</p>}
          <EzineBoard initial={data.submissions} issues={data.issues} files={data.files} notes={data.notes} demo={data.demo} />
        </>
      )}
    </main>
  )
}
