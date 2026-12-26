// Guild Posts feed: shared types and pure helpers (client + server safe, no database access).
// guild_slug values are the guild page ids used by /community/guilds/[id].


export type GuildPost = {
  id: string
  guildSlug: string
  title: string
  body: string
  excerpt: string | null
  imageUrl: string | null
  facebookGroupUrl: string | null
  facebookPostUrl: string | null
  authorName: string
  /** YYYY-MM-DD */
  postDate: string
  postedAt: string
  createdAt: string
}

export type GuildPostGuild = { slug: string; name: string; facebookGroupUrl: string | null }

/**
 * The 16 guild page ids (same ids as /community/guilds/[id] and the migration check constraint),
 * with each guild's Facebook group from data/community/purple-door/guilds.json.
 * Listed here (not imported) so the helper stays dependency-free; supabase/tests/guild-posts.test.mjs
 * checks this list against the guild data.
 */
export const GUILD_POST_GUILDS: GuildPostGuild[] = [
  { slug: 'guilds-alchemist-guild', name: 'Alchemist', facebookGroupUrl: 'https://facebook.com/groups/thepurpledooralchemistguild' },
  { slug: 'guilds-ancestor-guild', name: 'Ancestor', facebookGroupUrl: 'https://facebook.com/groups/thepurpledoorancestorguild' },
  { slug: 'guilds-animal-guild', name: 'Animal', facebookGroupUrl: 'https://facebook.com/groups/thepurpledooranimalguild' },
  { slug: 'guilds-artisan-guild', name: 'Artisan', facebookGroupUrl: 'https://facebook.com/groups/thepurpledoorartisanguild' },
  { slug: 'guilds-astrology-guild', name: 'Astrology', facebookGroupUrl: 'https://facebook.com/groups/thepurpledoorastrologyguild' },
  { slug: 'guilds-divination-guild', name: 'Divination', facebookGroupUrl: 'https://facebook.com/groups/thepurpledoordivinationguild' },
  { slug: 'guilds-eco-guild', name: 'Eco', facebookGroupUrl: 'https://facebook.com/groups/thepurpledoorecoguild' },
  { slug: 'guilds-elder-guild', name: 'Elder', facebookGroupUrl: 'https://facebook.com/groups/thepurpledoorelderguild' },
  { slug: 'guilds-forager-guild', name: 'Forager', facebookGroupUrl: 'https://facebook.com/groups/thepurpledoorforagerguild' },
  { slug: 'guilds-healer-guild', name: 'Healer', facebookGroupUrl: 'https://facebook.com/groups/thepurpledoorhealerguild' },
  { slug: 'guilds-herbalist-guild', name: 'Herbalist', facebookGroupUrl: 'https://facebook.com/groups/thepurpledoorherbalistguild' },
  { slug: 'guilds-lore-guild', name: 'Lore', facebookGroupUrl: 'https://facebook.com/groups/thepurpledoorloreguild' },
  { slug: 'guilds-musician-guild', name: 'Musician', facebookGroupUrl: 'https://facebook.com/groups/thepurpledoormusiciansguild' },
  { slug: 'guilds-oracle-guild', name: 'Oracle', facebookGroupUrl: 'https://facebook.com/groups/thepurpledoororacleguild' },
  { slug: 'guilds-warrior-guild', name: 'Warrior', facebookGroupUrl: 'https://facebook.com/groups/thepurpledoorwarriorguild' },
  { slug: 'guilds-witchling-guild', name: 'Witchling', facebookGroupUrl: 'https://facebook.com/groups/thepurpledoorwitchlingguild' },
]

const GUILD_SLUGS = new Set(GUILD_POST_GUILDS.map(g => g.slug))

export function isGuildSlug(value: unknown): value is string {
  return typeof value === 'string' && GUILD_SLUGS.has(value)
}

export function guildPostGuildName(slug: string): string {
  return GUILD_POST_GUILDS.find(g => g.slug === slug)?.name ?? slug
}

/** Only https links on facebook.com (or a subdomain) are rendered as Facebook links. */
export function safeFacebookUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const v = value.trim()
  if (!v || v.length > 2000) return null
  try {
    const u = new URL(v)
    if (u.protocol !== 'https:') return null
    const h = u.hostname.toLowerCase()
    return h === 'facebook.com' || h.endsWith('.facebook.com') ? u.toString() : null
  } catch {
    return null
  }
}

/** Images: https URLs or site-relative paths such as /community/guilds/<id>.webp. */
export function safeImageUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const v = value.trim()
  if (!v || v.length > 2000) return null
  if (v.startsWith('/') && !v.startsWith('//')) return v
  try {
    return new URL(v).protocol === 'https:' ? v : null
  } catch {
    return null
  }
}

/** Facebook group for a post: the post's own link, else the guild's group from the guild data. */
export function postFacebookGroupUrl(post: Pick<GuildPost, 'guildSlug' | 'facebookGroupUrl'>): string | null {
  return safeFacebookUrl(post.facebookGroupUrl) ?? GUILD_POST_GUILDS.find(g => g.slug === post.guildSlug)?.facebookGroupUrl ?? null
}

export function guildHref(slug: string): string {
  return '/community/guilds/' + encodeURIComponent(slug)
}

/** Short teaser: the excerpt when given, otherwise the body trimmed at a word boundary. */
export function postTeaser(post: Pick<GuildPost, 'excerpt' | 'body'>, max = 220): string {
  const ex = post.excerpt?.trim()
  if (ex) return ex
  const body = post.body.trim().replace(/\s+/g, ' ')
  if (body.length <= max) return body
  const cut = body.slice(0, max)
  const at = cut.lastIndexOf(' ')
  return (at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,;:.]+$/, '') + '…'
}

/** True when the full body says more than the teaser shows. */
export function hasMoreThanTeaser(post: Pick<GuildPost, 'excerpt' | 'body'>, max = 220): boolean {
  const body = post.body.trim().replace(/\s+/g, ' ')
  return body !== postTeaser(post, max)
}

/** "December 26, 2026" from a YYYY-MM-DD date, without time-zone shifting. */
export function formatPostDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? '')
  if (!m) return date ?? ''
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}

/** Newest first: posted_at desc, then created_at desc. */
export function sortGuildPosts<T extends Pick<GuildPost, 'postedAt' | 'createdAt'>>(posts: T[]): T[] {
  return [...posts].sort((a, b) => b.postedAt.localeCompare(a.postedAt) || b.createdAt.localeCompare(a.createdAt))
}

/** Map a database row (snake_case) to a GuildPost; returns null for rows with an unknown guild. */
export function mapGuildPostRow(r: Record<string, unknown>): GuildPost | null {
  const guildSlug = String(r.guild_slug ?? '')
  if (!isGuildSlug(guildSlug)) return null
  const postDate = r.post_date ? String(r.post_date).slice(0, 10) : String(r.posted_at ?? '').slice(0, 10)
  return {
    id: String(r.id),
    guildSlug,
    title: String(r.title ?? ''),
    body: String(r.body ?? ''),
    excerpt: r.excerpt ? String(r.excerpt) : null,
    imageUrl: safeImageUrl(r.image_url),
    facebookGroupUrl: safeFacebookUrl(r.facebook_group_url),
    facebookPostUrl: safeFacebookUrl(r.facebook_post_url),
    authorName: r.author_name ? String(r.author_name) : 'Gussy & Grymm',
    postDate,
    postedAt: String(r.posted_at ?? ''),
    createdAt: String(r.created_at ?? ''),
  }
}
