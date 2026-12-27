import { page, H1, muted, link } from '@/components/community/ui'
import { getViewer } from '@/lib/data/community'
import { getDmThreadMessages, getMyProfile, listMyDmThreads, markDmThreadRead } from '@/lib/data/social'
import MessagesClient from '@/components/community/social/MessagesClient'

export const dynamic = 'force-dynamic'

export default async function MessagesPage({ searchParams }: { searchParams?: { thread?: string } }) {
  const v = await getViewer()
  const currentUserId = v.kind === 'member' ? v.userId : ''
  const [me, threads] = await Promise.all([
    getMyProfile(),
    listMyDmThreads(),
  ])
  const selectedId = searchParams?.thread && threads.some(t => t.id === searchParams.thread)
    ? searchParams.thread
    : (threads[0]?.id ?? null)
  const initialMessages = selectedId ? await getDmThreadMessages(selectedId) : []
  if (selectedId) await markDmThreadRead(selectedId)

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community" style={link}>Community Home</a> / Messages
      </p>
      <H1>Direct Messages</H1>
      <p style={muted}>
        Private, opt-in 1-to-1 notes between community members. Both people must opt in before starting a new conversation.
      </p>
      <MessagesClient
        initialThreads={threads}
        initialThreadId={selectedId}
        initialMessages={initialMessages}
        currentUserId={currentUserId}
        allowDms={Boolean(me?.allowDms)}
      />
    </main>
  )
}
