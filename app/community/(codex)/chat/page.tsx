import { redirect } from 'next/navigation'
import { page, link } from '@/components/community/ui'
import { ChatHubList, type ChatHubRow } from '@/components/community/ChatHubClient'
import { getViewer, canUseCodex, getMyGuilds, DEMO_COMMUNITY_USER } from '@/lib/data/community'
import { listChannels, listMessages } from '@/lib/data/chat'
import { getMyProfile, listMyDmThreads } from '@/lib/data/social'
import { getPrivacySettings } from '@/lib/data/pagan-features'
import { listPublishedCommunityEvents } from '@/lib/community/events-db'
import { displayTitle } from '@/lib/community/gatherings'
import { GUILDS, guildName } from '@/lib/community/codex'
import { memberLabel } from '@/lib/community/social'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'Chat · The Purple Door Compendium' }

type Activity = { body: string; at: string; userId: string | null; author?: string | null }
type RoomActivity = { latest?: Activity; other?: Activity }

function addActivity(map: Map<string, RoomActivity>, key: string, a: Activity, userId: string) {
  const room = map.get(key) ?? {}
  if (!room.latest || Date.parse(a.at) > Date.parse(room.latest.at)) room.latest = a
  if (a.userId !== userId && (!room.other || Date.parse(a.at) > Date.parse(room.other.at))) room.other = a
  map.set(key, room)
}

function longDate(iso: string) {
  const d = iso.length === 10 ? new Date(iso + 'T12:00:00Z') : new Date(iso)
  return d.toLocaleDateString('en-US', {
    timeZone: iso.length === 10 ? 'UTC' : 'America/Detroit',
    month: 'long', day: 'numeric', year: 'numeric',
  })
}

function timeLabel(iso: string) {
  const time = new Date(iso).toLocaleTimeString('en-US', {
    timeZone: 'America/Detroit', hour: 'numeric', minute: '2-digit',
  })
  return longDate(iso) + ' at ' + time
}

function snippet(a: Activity, userId: string) {
  const text = (a.body || 'Shared a photo').replace(/\s+/g, ' ').trim()
  const chars = Array.from(text)
  const short = chars.length > 140 ? chars.slice(0, 137).join('').trimEnd() + '…' : text
  const author = a.userId === userId ? 'You' : a.author
  return author ? author + ': ' + short : short
}

// Read through the signed-in member's client so existing row-level security applies.
async function readAll<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await fetchPage(from, from + 999)
    if (error) throw new Error('We couldn’t load chat activity. Please try again.')
    const rows = (data ?? []) as T[]
    out.push(...rows)
    if (rows.length < 1000) break
  }
  return out
}

export default async function ChatHome() {
  const v = await getViewer()
  if (v.kind === 'signed_out') redirect('/login')
  if (!canUseCodex(v)) redirect('/community')
  const userId = v.kind === 'member' ? v.userId : DEMO_COMMUNITY_USER

  const [channels, mine, eventsRes, profile, privacy] = await Promise.all([
    listChannels(),
    getMyGuilds(),
    listPublishedCommunityEvents(),
    getMyProfile(),
    getPrivacySettings(),
  ])

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Detroit' })
  const upcoming = eventsRes.events
    .filter(e => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.startAt).localeCompare(String(b.startAt)))

  const activity = new Map<string, RoomActivity>()
  const notifications: { href: string | null; created_at: string }[] = []
  let loadError = false

  try {
    if (v.kind === 'demo') {
      for (const c of channels) {
        const messages = await listMessages(c.id)
        for (const m of messages) addActivity(activity, 'channel:' + c.id, { body: m.body, at: m.createdAt, userId: m.userId, author: m.authorName }, userId)
      }
    } else {
      const sb = createServerSupabase()
      if (!sb) throw new Error('We couldn’t reach our community records just now. Please try again in a moment.')
      type ChatMsg = { channel_id: string; user_id: string | null; author_name: string | null; body: string; created_at: string }
      type Post = { id: string; user_id: string | null; body: string; guild_slug: string | null; created_at: string }
      type Comment = { user_id: string | null; target_type: string; target_id: string; body: string; created_at: string }

      const [chat, posts, eventComments, notif] = await Promise.all([
        Promise.all(channels.map(async c => {
          const select = 'channel_id, user_id, author_name, body, created_at'
          const [latest, other] = await Promise.all([
            sb.from('chat_messages').select(select).eq('channel_id', c.id).order('created_at', { ascending: false }).limit(1),
            sb.from('chat_messages').select(select).eq('channel_id', c.id).neq('user_id', userId).order('created_at', { ascending: false }).limit(1),
          ])
          if (latest.error || other.error) throw new Error('We couldn’t load chat activity. Please try again.')
          return [...((latest.data ?? []) as ChatMsg[]), ...((other.data ?? []) as ChatMsg[])]
        })),
        readAll<Post>((from, to) => sb.from('hearth_posts').select('id, user_id, body, guild_slug, created_at')
          .eq('status', 'published').order('created_at', { ascending: false }).order('id').range(from, to)),
        readAll<Comment>((from, to) => sb.from('social_comments').select('user_id, target_type, target_id, body, created_at')
          .eq('target_type', 'event').eq('status', 'published').order('created_at', { ascending: false }).order('id').range(from, to)),
        readAll<{ href: string | null; created_at: string; kind: string }>((from, to) =>
          sb.from('community_notifications').select('href, created_at, kind')
            .eq('user_id', userId).is('read_at', null).neq('kind', 'dm')
            .order('created_at', { ascending: false }).order('id').range(from, to)),
      ])
      for (const m of chat.flat()) {
        if (!m) continue
        addActivity(activity, 'channel:' + m.channel_id, { body: m.body, at: m.created_at, userId: m.user_id, author: m.author_name }, userId)
      }

      const postRooms = new Map<string, string[]>()
      const recordPostActivity = (rooms: string[], a: Activity) => {
        for (const room of rooms) addActivity(activity, room, a, userId)
      }
      for (const p of posts) {
        const rooms = ['hearth']
        if (p.guild_slug) rooms.push('guild:' + p.guild_slug)
        postRooms.set(p.id, rooms)
        recordPostActivity(rooms, { body: p.body, at: p.created_at, userId: p.user_id })
      }

      const comments = posts.length
        ? await readAll<Comment>((from, to) => sb.from('social_comments').select('user_id, target_type, target_id, body, created_at')
            .eq('target_type', 'hearth_post').eq('status', 'published').order('created_at', { ascending: false }).order('id').range(from, to))
        : []
      for (const c of comments) {
        const rooms = postRooms.get(c.target_id)
        if (rooms) recordPostActivity(rooms, { body: c.body, at: c.created_at, userId: c.user_id })
      }
      for (const c of eventComments) {
        addActivity(activity, 'event:' + c.target_id, { body: c.body, at: c.created_at, userId: c.user_id }, userId)
      }
      for (const n of notif) {
        if (n.kind !== 'dm') notifications.push(n)
      }
    }
  } catch {
    loadError = true
  }

  function notificationFor(match: (href: string) => boolean): string | null {
    let latest: string | null = null
    for (const n of notifications) {
      if (n.href && match(n.href) && (!latest || Date.parse(n.created_at) > Date.parse(latest))) latest = n.created_at
    }
    return latest
  }

  function row(key: string, href: string, title: string, fallback: string, match: (href: string) => boolean, subtitle?: string): ChatHubRow {
    const a = activity.get(key)
    return {
      key, href, title, subtitle,
      snippet: a?.latest ? snippet(a.latest, userId) : fallback,
      timeLabel: a?.latest ? timeLabel(a.latest.at) : undefined,
      otherActivityAt: a?.other?.at ?? null,
      notificationAt: notificationFor(match),
    }
  }

  const pathOf = (href: string) => href.split(/[?#]/)[0]
  const channelRow = (c: { id: string; name: string; description: string | null }) =>
    row('channel:' + c.id, '/community/chat/' + encodeURIComponent(c.id),
      c.id === 'soul-care-sundays' ? 'Soul Care Sundays chat' : c.name,
      c.description || 'No messages yet. Start the conversation.',
      h => pathOf(h) === '/community/chat/' + c.id)

  const dedicatedCommunity = channels.some(c => c.id === 'community' || c.id === 'community-chat' || /^community( chat)?$/i.test(c.name))
  const community: ChatHubRow[] = []
  if (!dedicatedCommunity) {
    community.push(row('hearth', '/community/hearth', 'Community Chat · The Hearth',
      'Talk with everyone in the community.', h => pathOf(h) === '/community/hearth'))
  }
  const orderedChannels = channels.slice().sort((a, b) => {
    const rank = (c: { id: string; name: string }) => c.id === 'community' || c.id === 'community-chat' || /^community( chat)?$/i.test(c.name) ? 0 : c.id === 'soul-care-sundays' ? 1 : 2
    return rank(a) - rank(b)
  })
  community.push(...orderedChannels.map(channelRow))

  const joined = new Set(mine.map(g => g.guildId))
  const guildRow = (g: typeof GUILDS[number]) => {
    const path = '/community/guilds/' + encodeURIComponent(g.id)
    return row('guild:' + g.id, path + '#guild-hall', guildName(g) + ' Guild Hall',
      'No discussion yet.', h => pathOf(h) === path)
  }
  const myGuilds = GUILDS.filter(g => joined.has(g.id)).map(guildRow)
  const otherGuilds = GUILDS.filter(g => !joined.has(g.id)).map(guildRow)

  const eventRows = upcoming.map(e => {
    const path = '/community/events/' + encodeURIComponent(e.id)
    return {
      active: activity.has('event:' + e.id),
      data: row('event:' + e.id, path + '#event-chatter', displayTitle(e),
        'No chatter yet.', h => pathOf(h) === path,
        'Gathering on ' + longDate(e.date) + (e.startLabel ? ' · ' + e.startLabel : '')),
    }
  })
  const firstEvents = eventRows.filter((e, i) => i < 6 || e.active || Boolean(e.data.notificationAt)).map(e => e.data)
  const laterEvents = eventRows.filter((e, i) => !(i < 6 || e.active || Boolean(e.data.notificationAt))).map(e => e.data)

  const allowDms = Boolean(profile?.allowDms)
  const dmThreads = allowDms
    ? (await listMyDmThreads()).filter(t => !t.blockedEitherWay)
        .sort((a, b) => Date.parse(b.lastMessage?.createdAt ?? b.updatedAt) - Date.parse(a.lastMessage?.createdAt ?? a.updatedAt))
    : []
  const discreet = privacy.neutralInApp
  const dmUnread = dmThreads.reduce((sum, t) => sum + t.unreadCount, 0)
  const latestDm = dmThreads.find(t => t.lastMessage)

  const dmText = (t: typeof dmThreads[number]) => {
    if (!t.lastMessage) return 'No messages yet.'
    if (discreet) return 'You’ve received a private message. Open Messages to read it.'
    return snippet({
      body: t.lastMessage.body, at: t.lastMessage.createdAt, userId: t.lastMessage.senderId,
      author: memberLabel(t.otherProfile),
    }, userId)
  }

  const messages: ChatHubRow[] = allowDms ? [
    {
      key: 'messages', href: '/community/messages', title: 'Open all direct messages',
      snippet: latestDm ? dmText(latestDm) : 'These are the private conversations you’ve chosen to have with other members.',
      timeLabel: latestDm?.lastMessage ? timeLabel(latestDm.lastMessage.createdAt) : undefined,
      serverUnread: dmUnread > 0,
    },
    ...dmThreads.slice(0, 5).map(t => ({
      key: 'dm:' + t.id,
      href: '/community/messages?thread=' + encodeURIComponent(t.id),
      title: discreet ? 'Private conversation' : memberLabel(t.otherProfile),
      snippet: dmText(t),
      timeLabel: timeLabel(t.lastMessage?.createdAt ?? t.updatedAt),
      serverUnread: t.unreadCount > 0,
    })),
  ] : []

  return (
    <main style={page} className="chat-hub">
      <h1>Chat</h1>
      <p className="chat-hub-intro">Choose any conversation to join in. These conversations are just for community members.</p>
      {loadError && <p role="alert">We couldn’t show some of the latest messages. You can still open any conversation on this page.</p>}

      <section aria-labelledby="chat-community">
        <h2 id="chat-community">Community</h2>
        <ChatHubList rows={community} userId={userId} />
      </section>

      <section aria-labelledby="chat-guilds">
        <h2 id="chat-guilds">My Guilds</h2>
        {myGuilds.length ? <ChatHubList rows={myGuilds} userId={userId} /> :
          <p>You have not joined a guild yet. <a href="/community/guilds" style={link}>See all guilds</a></p>}
        {otherGuilds.length > 0 && (
          <details className="chat-hub-more">
            <summary>Browse other guilds ({otherGuilds.length})</summary>
            <ChatHubList rows={otherGuilds} userId={userId} />
          </details>
        )}
      </section>

      <section aria-labelledby="chat-events">
        <h2 id="chat-events">Events</h2>
        {upcoming.length ? <ChatHubList rows={firstEvents} userId={userId} /> : <p>We haven’t scheduled any more gatherings yet. Please check back soon.</p>}
        {laterEvents.length > 0 && (
          <details className="chat-hub-more">
            <summary>Show later gatherings ({laterEvents.length})</summary>
            <ChatHubList rows={laterEvents} userId={userId} />
          </details>
        )}
      </section>

      {allowDms && (
        <section aria-labelledby="chat-messages">
          <h2 id="chat-messages">Messages</h2>
          <ChatHubList rows={messages} userId={userId} />
        </section>
      )}

      <p className="chat-hub-intro"><a href="/community/soul-care-sunday" style={link}>About Soul Care Sunday</a></p>
    </main>
  )
}
