import 'server-only'
import { dataSource } from './source'
import { createServerSupabase } from '@/lib/supabase/server'
import { getViewer, canUseCodex } from './community'
import {
  isGuildSlug,
  mapGuildPostRow,
  sortGuildPosts,
  type GuildPost,
} from '@/lib/community/guild-posts'

// Guild Posts feed data layer. Reads published rows from public.community_guild_posts with the
// signed-in member's session (RLS applies). Community-side only.
//  - demo mode (Supabase not configured): returns clearly labelled sample posts so the feed renders
//  - table not created yet (migration not applied) or any read error: returns an empty list

const COLS = 'id, guild_slug, title, body, excerpt, image_url, facebook_group_url, facebook_post_url, author_name, post_date, posted_at, created_at'

export type GuildPostsResult = { posts: GuildPost[]; demo: boolean }

function sample(n: number, guildSlug: string, date: string, title: string, body: string, excerpt: string | null = null): GuildPost {
  const at = date + 'T14:0' + n + ':00.000Z'
  return {
    id: 'demo-guild-post-' + n,
    guildSlug,
    title,
    body,
    excerpt,
    imageUrl: '/community/guilds/' + guildSlug + '.webp',
    facebookGroupUrl: null,
    facebookPostUrl: null,
    authorName: 'Gussy & Grymm',
    postDate: date,
    postedAt: at,
    createdAt: at,
  }
}

/** Sample posts for demo mode only. Not real posts; the cards say so. */
export const DEMO_GUILD_POSTS: GuildPost[] = [
  sample(1, 'guilds-herbalist-guild', '2026-12-26', 'Sample post: Herb of the Day',
    'This is a sample Guild Post shown only in demo mode.\n\nWhen the daily guild posts are added, each one appears here with a link to its guild page and to the guild\'s Facebook group.'),
  sample(2, 'guilds-artisan-guild', '2026-12-26', 'Sample post: From the Artisan Guild worktable',
    'This is a sample Guild Post shown only in demo mode. It shows how a longer post reads on a phone: the card shows a short teaser, and "Read the full post" opens the rest.\n\nThe full text keeps its paragraph breaks, so a longer daily post stays easy to read. Each post links back to its guild, so members can visit the guild page, see its shelves, and join when they are ready.'),
  sample(3, 'guilds-musician-guild', '2026-12-25', 'Sample post: Sound and song for the season',
    'This is a sample Guild Post shown only in demo mode, from the Musician Guild.', 'A short sample teaser for the Musician Guild.'),
  sample(4, 'guilds-lore-guild', '2026-12-25', 'Sample post: A tale from the Lore Guild',
    'This is a sample Guild Post shown only in demo mode, from the Lore Guild.'),
]

export async function listGuildPosts(opts?: { guildSlug?: string | null; limit?: number }): Promise<GuildPostsResult> {
  const limit = Math.max(1, Math.min(opts?.limit ?? 20, 100))
  const guildSlug = opts?.guildSlug && isGuildSlug(opts.guildSlug) ? opts.guildSlug : null
  if (opts?.guildSlug && !guildSlug) return { posts: [], demo: dataSource() === 'mock' }

  const v = await getViewer()
  if (!canUseCodex(v)) return { posts: [], demo: false }

  if (dataSource() === 'mock') {
    const posts = sortGuildPosts(DEMO_GUILD_POSTS.filter(p => !guildSlug || p.guildSlug === guildSlug)).slice(0, limit)
    return { posts, demo: true }
  }

  try {
    const sb = createServerSupabase()
    if (!sb) return { posts: [], demo: false }
    let q = sb
      .from('community_guild_posts')
      .select(COLS)
      .eq('published', true)
      .order('posted_at', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit)
    if (guildSlug) q = q.eq('guild_slug', guildSlug)
    const { data, error } = await q
    if (error || !data) return { posts: [], demo: false }
    const posts = (data as unknown as Record<string, unknown>[])
      .map(mapGuildPostRow)
      .filter((p): p is GuildPost => p !== null)
    return { posts: sortGuildPosts(posts), demo: false }
  } catch {
    return { posts: [], demo: false }
  }
}
