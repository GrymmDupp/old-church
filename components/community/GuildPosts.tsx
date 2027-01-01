import type { CSSProperties } from 'react'
import ReactionBar from '@/components/community/social/ReactionBar'
import CommentThread from '@/components/community/social/CommentThread'
import { H2, Card, muted, link } from './ui'
import {
  formatPostDate,
  guildHref,
  guildPostGuildName,
  hasMoreThanTeaser,
  postFacebookGroupUrl,
  postTeaser,
  safeFacebookUrl,
  GUILD_POST_GUILDS,
  type GuildPost,
} from '@/lib/community/guild-posts'

// Guild Posts feed: daily guild posts, each linking back to its guild page and its Facebook group/post.
// Server component (native <details> for "Read the full post"), styled with the community theme variables.

const wrap: CSSProperties = { overflowWrap: 'anywhere', wordBreak: 'break-word', minWidth: 0 }
const pill: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', maxWidth: '100%', padding: '6px 12px', borderRadius: 999,
  border: '1px solid var(--accent)', color: 'var(--accent)', textDecoration: 'none', fontSize: 14, lineHeight: 1.3,
  ...wrap,
}
const badge: CSSProperties = {
  display: 'inline-block', maxWidth: '100%', padding: '2px 10px', borderRadius: 999, background: 'var(--raised)',
  border: '1px solid var(--line)', color: 'var(--accent)', fontWeight: 600, fontSize: 13, textDecoration: 'none', ...wrap,
}

export function GuildPostCard({ post, compact = false, showGuild = true }: { post: GuildPost; compact?: boolean; showGuild?: boolean }) {
  const guild = guildPostGuildName(post.guildSlug)
  const group = postFacebookGroupUrl(post)
  const fbPost = safeFacebookUrl(post.facebookPostUrl)
  const teaser = postTeaser(post, compact ? 160 : 240)
  const more = hasMoreThanTeaser(post, compact ? 160 : 240)
  return (
    <article aria-label={post.title} style={{ minWidth: 0, maxWidth: '100%' }}>
      <Card style={{ marginBottom: 0, padding: compact ? 14 : 18, height: '100%', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', gap: compact ? 12 : 16, alignItems: 'flex-start', flexWrap: 'wrap', minWidth: 0 }}>
          {post.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.imageUrl}
              alt=""
              width={compact ? 64 : 88}
              height={compact ? 64 : 88}
              loading="lazy"
              referrerPolicy="no-referrer"
              style={{ width: compact ? 64 : 88, height: compact ? 64 : 88, objectFit: 'cover', borderRadius: 'var(--radius)', border: '1px solid var(--line)', flex: '0 0 auto', background: 'var(--raised)' }}
            />
          ) : null}
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <div style={{ display: 'flex', gap: '4px 10px', alignItems: 'center', flexWrap: 'wrap', marginBottom: 6, minWidth: 0 }}>
              {showGuild ? <a href={guildHref(post.guildSlug)} style={badge}>{guild} Guild</a> : null}
              <time dateTime={post.postDate} style={{ ...muted, fontSize: 13 }}>{formatPostDate(post.postDate)}</time>
              <span style={{ ...muted, fontSize: 13, ...wrap }}>· {post.authorName}</span>
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: compact ? 20 : 22, ...wrap }}>{post.title}</h3>
            <p style={{ margin: 0, whiteSpace: 'pre-line', ...wrap }}>{more ? teaser : post.body.trim()}</p>
            {more ? (
              <details style={{ marginTop: 6, minWidth: 0 }}>
                <summary style={{ cursor: 'pointer', color: 'var(--accent)', fontSize: 14 }}>Read the full post</summary>
                <p style={{ margin: '6px 0 0', whiteSpace: 'pre-line', ...wrap }}>{post.body.trim()}</p>
              </details>
            ) : null}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12, minWidth: 0 }}>
              <a href={guildHref(post.guildSlug)} style={pill}>Visit the {guild} Guild →</a>
              {fbPost ? <a href={fbPost} style={pill} target="_blank" rel="noopener noreferrer">View on Facebook</a> : null}
              {group ? <a href={group} style={pill} target="_blank" rel="noopener noreferrer">{guild} Guild on Facebook</a> : null}
            </div>
            <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--line)' }}>
              <ReactionBar
                targetType="guild_post"
                targetId={post.id}
                href={guildHref(post.guildSlug) + '#guild-posts'}
                compact
              />
              <CommentThread
                targetType="guild_post"
                targetId={post.id}
                href={guildHref(post.guildSlug) + '#guild-posts'}
              />
            </div>
          </div>
        </div>
      </Card>
    </article>
  )
}

function DemoNote({ demo }: { demo: boolean }) {
  return demo ? <p style={{ ...muted, margin: '0 0 10px' }}>Demo mode: these are sample posts, not real guild posts.</p> : null
}

const list: CSSProperties = { display: 'grid', gap: 12, minWidth: 0 }

/** Compact "latest guild posts" block for the Today page (/community/sky, also /community/today). */
export function LatestGuildPosts({ posts, demo }: { posts: GuildPost[]; demo: boolean }) {
  return (
    <section id="guild-posts" aria-labelledby="latest-guild-posts-heading" style={{ minWidth: 0 }}>
      <H2><span id="latest-guild-posts-heading">Latest Guild Posts</span></H2>
      <p style={{ ...muted, marginTop: 0 }}>Daily posts from the guilds, shared here and in each guild&apos;s Facebook group.</p>
      <DemoNote demo={demo} />
      {posts.length ? (
        <div style={list}>{posts.map(p => <GuildPostCard key={p.id} post={p} compact />)}</div>
      ) : (
        <Card style={{ marginBottom: 0 }}><p style={{ ...muted, margin: 0 }}>Our guilds haven’t shared any posts yet. Please check back soon.</p></Card>
      )}
      <p style={{ margin: '12px 0 0' }}><a href="/community/guilds#guild-posts" style={link}>See all Guild Posts →</a></p>
    </section>
  )
}

/** Full Guild Posts feed for /community/guilds, with anchor #guild-posts and guild filter links. */
export function GuildPostsFeed({ posts, demo, activeGuild }: { posts: GuildPost[]; demo: boolean; activeGuild: string | null }) {
  const chip = (active: boolean): CSSProperties => ({
    ...pill,
    padding: '4px 10px',
    fontSize: 13,
    background: active ? 'var(--accent)' : 'transparent',
    color: active ? 'var(--btn-fg)' : 'var(--accent)',
  })
  return (
    <section id="guild-posts" aria-labelledby="guild-posts-heading" style={{ minWidth: 0, scrollMarginTop: 96 }}>
      <H2><span id="guild-posts-heading">Guild Posts</span></H2>
      <p style={{ ...muted, marginTop: 0 }}>The daily guild posts, also shared in each guild&apos;s Facebook group. Open a guild to see its shelves and join.</p>
      <DemoNote demo={demo} />
      <nav aria-label="Filter Guild Posts by guild" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '0 0 14px', minWidth: 0 }}>
        <a href="/community/guilds#guild-posts" style={chip(!activeGuild)} aria-current={!activeGuild ? 'true' : undefined}>All guilds</a>
        {GUILD_POST_GUILDS.map(g => (
          <a key={g.slug} href={'/community/guilds?guild=' + encodeURIComponent(g.slug) + '#guild-posts'} style={chip(activeGuild === g.slug)} aria-current={activeGuild === g.slug ? 'true' : undefined}>{g.name}</a>
        ))}
      </nav>
      {posts.length ? (
        <div style={list}>{posts.map(p => <GuildPostCard key={p.id} post={p} />)}</div>
      ) : (
        <Card style={{ marginBottom: 0 }}>
          <p style={{ ...muted, margin: 0 }}>
            {activeGuild ? <>No posts yet from the {guildPostGuildName(activeGuild)} Guild. <a href="/community/guilds#guild-posts" style={link}>See all guilds</a>.</> : 'Our guilds haven’t shared any posts yet. Please check back soon.'}
          </p>
        </Card>
      )}
    </section>
  )
}

/** Compact block of recent posts for one guild page. Renders nothing when the guild has no posts. */
export function GuildRecentPosts({ posts, demo, guildSlug, hideHeading = false }: { posts: GuildPost[]; demo: boolean; guildSlug: string; hideHeading?: boolean }) {
  if (!posts.length) return null
  return (
    <section id="guild-posts" aria-labelledby="guild-recent-posts-heading" style={{ minWidth: 0 }}>
      {hideHeading ? null : <H2><span id="guild-recent-posts-heading">Recent Guild Posts</span></H2>}
      <DemoNote demo={demo} />
      <div style={list}>{posts.map(p => <GuildPostCard key={p.id} post={p} compact showGuild={false} />)}</div>
      <p style={{ margin: '12px 0 0' }}>
        <a href={'/community/guilds?guild=' + encodeURIComponent(guildSlug) + '#guild-posts'} style={link}>All posts from this guild →</a>
      </p>
    </section>
  )
}
