'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

// Keeps the chat fresh. With Supabase keys: a Realtime subscription on this channel (row-level security still applies
// to the change feed). Without keys (demo mode): refresh every 10 seconds.
export default function ChatLive({ channelId }: { channelId: string }) {
  const router = useRouter()
  useEffect(() => {
    const sb = createClient()
    if (!sb) {
      const t = setInterval(() => router.refresh(), 10000)
      return () => clearInterval(t)
    }
    const ch = sb.channel('chat-' + channelId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages', filter: 'channel_id=eq.' + channelId }, () => router.refresh())
      .subscribe()
    const fallback = setInterval(() => router.refresh(), 60000) // safety net if the socket drops
    return () => { clearInterval(fallback); sb.removeChannel(ch) }
  }, [channelId, router])
  return null
}
