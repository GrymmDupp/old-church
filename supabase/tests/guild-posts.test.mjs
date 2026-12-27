// Guild Posts feed: pure helper checks (guild slugs, links, teasers, dates) and migration/UI wiring.
// Usage: node supabase/tests/guild-posts.test.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  GUILD_POST_GUILDS, isGuildSlug, safeFacebookUrl, safeImageUrl, postFacebookGroupUrl, postTeaser,
  hasMoreThanTeaser, formatPostDate, sortGuildPosts, mapGuildPostRow, guildHref,
} from '../../lib/community/guild-posts.ts'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const read = p => fs.readFileSync(path.join(root, p), 'utf8')
let fail = 0
const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  -> ' + detail)); if (!ok) fail++ }

const codexGuilds = JSON.parse(read('data/community/codex/codex.json')).entries.filter(e => e.collection === 'guilds').map(e => e.id).sort()
const slugs = GUILD_POST_GUILDS.map(g => g.slug).sort()
check('16 guild slugs', slugs.length === 16, String(slugs.length))
check('guild slugs match the 16 guild page ids', JSON.stringify(slugs) === JSON.stringify(codexGuilds), slugs.join(','))
check('every guild has a Facebook group fallback', GUILD_POST_GUILDS.every(g => /^https:\/\/(www\.)?facebook\.com\/groups\//.test(g.facebookGroupUrl ?? '')), GUILD_POST_GUILDS.filter(g => !g.facebookGroupUrl).map(g => g.slug).join(','))
check('isGuildSlug accepts a real slug', isGuildSlug('guilds-herbalist-guild'))
check('isGuildSlug rejects unknown / short names', !isGuildSlug('herbalist') && !isGuildSlug('guilds-unknown-guild') && !isGuildSlug(null))

const mig = read('supabase/migrations/20261226120000_community_guild_posts.sql')
const migSlugs = [...mig.matchAll(/'(guilds-[a-z-]+)'/g)].map(m => m[1]).sort()
check('migration check constraint lists exactly the 16 guild slugs', JSON.stringify(migSlugs) === JSON.stringify(codexGuilds), migSlugs.join(','))
check('migration enables RLS', /alter table public\.community_guild_posts enable row level security/.test(mig))
check('migration revokes anon', /revoke all on public\.community_guild_posts from anon/.test(mig))
check('migration wraps admin/community_participant helpers in (select ...)', /\(select public\.is_admin\(\)\)/.test(mig) && /\(select public\.is_community_participant\(\)\)/.test(mig) && !/[^(]public\.is_admin\(\)/.test(mig.replace(/\(select public\.is_admin\(\)\)/g, '')) && !/[^(]public\.is_community_participant\(\)/.test(mig.replace(/\(select public\.is_community_participant\(\)\)/g, '')))
check('migration adds partial feed indexes', /community_guild_posts_feed_idx[\s\S]*where published = true/.test(mig) && /community_guild_posts_guild_feed_idx[\s\S]*where published = true/.test(mig))
check('migration adds updated_at trigger', /create trigger community_guild_posts_touch/.test(mig))

check('safeFacebookUrl accepts https facebook group', safeFacebookUrl('https://www.facebook.com/groups/thepurpledoorherbalistguild') !== null)
check('safeFacebookUrl rejects other hosts and javascript:', safeFacebookUrl('https://evil.example/facebook.com') === null && safeFacebookUrl('javascript:alert(1)') === null && safeFacebookUrl('http://facebook.com/x') === null)
check('safeImageUrl accepts site path and https, rejects others', safeImageUrl('/community/guilds/x.webp') === '/community/guilds/x.webp' && safeImageUrl('https://example.com/a.jpg') !== null && safeImageUrl('//example.com/a.jpg') === null && safeImageUrl('data:image/png;base64,x') === null)
check('post falls back to guild Facebook group', postFacebookGroupUrl({ guildSlug: 'guilds-musician-guild', facebookGroupUrl: null }) === 'https://facebook.com/groups/thepurpledoormusiciansguild')
check('post uses its own Facebook group when set', postFacebookGroupUrl({ guildSlug: 'guilds-musician-guild', facebookGroupUrl: 'https://www.facebook.com/groups/other' }) === 'https://www.facebook.com/groups/other')
check('guild href', guildHref('guilds-lore-guild') === '/community/guilds/guilds-lore-guild')

const long = 'word '.repeat(80).trim()
check('teaser uses excerpt when present', postTeaser({ excerpt: 'Short teaser', body: long }) === 'Short teaser')
const t = postTeaser({ excerpt: null, body: long })
check('teaser trims long body at a word', t.length <= 221 && t.endsWith('…') && !t.includes('wor…'), t)
check('short body is its own teaser', postTeaser({ excerpt: '  ', body: 'Hello there.' }) === 'Hello there.')
check('hasMoreThanTeaser detects trimmed body', hasMoreThanTeaser({ excerpt: null, body: long }) && !hasMoreThanTeaser({ excerpt: null, body: 'Short.' }))
check('formatPostDate does not shift the day', formatPostDate('2026-12-26') === 'December 26, 2026', formatPostDate('2026-12-26'))

const sorted = sortGuildPosts([
  { id: 'a', postedAt: '2026-12-25T10:00:00Z', createdAt: '2026-12-25T10:00:00Z' },
  { id: 'b', postedAt: '2026-12-26T10:00:00Z', createdAt: '2026-12-26T10:00:00Z' },
  { id: 'c', postedAt: '2026-12-26T10:00:00Z', createdAt: '2026-12-26T11:00:00Z' },
]).map(p => p.id).join('')
check('sort newest posted_at, then created_at', sorted === 'cba', sorted)

const mapped = mapGuildPostRow({ id: 'x', guild_slug: 'guilds-lore-guild', title: 'T', body: 'B', image_url: 'javascript:x', facebook_post_url: 'https://example.com', post_date: '2026-12-26', posted_at: 'a', created_at: 'b' })
check('row mapping drops unsafe image and non-Facebook post URL', mapped && mapped.imageUrl === null && mapped.facebookPostUrl === null && mapped.authorName === 'Gussy & Grymm')
check('row mapping drops unknown guild', mapGuildPostRow({ id: 'y', guild_slug: 'nope', title: 'T', body: 'B' }) === null)

const ui = read('components/community/GuildPosts.tsx')
check('cards link to the guild page', ui.includes('guildHref(post.guildSlug)'))
check('Facebook links open safely in a new tab', (ui.match(/target="_blank" rel="noopener noreferrer"/g) ?? []).length >= 2)
check('feed section has anchor id guild-posts', ui.includes('id="guild-posts"'))
const loader = read('lib/data/guild-posts.ts')
check('loader filters published and orders by posted_at desc, created_at desc', loader.includes(".eq('published', true)") && loader.includes("order('posted_at', { ascending: false })") && loader.includes("order('created_at', { ascending: false })"))
check('loader returns empty list on error', /if \(error \|\| !data\) return \{ posts: \[\]/.test(loader) && /catch \{\s*return \{ posts: \[\]/.test(loader))
for (const p of ['app/community/(codex)/sky/page.tsx', 'app/community/(codex)/guilds/page.tsx', 'app/community/(codex)/guilds/[id]/page.tsx'])
  check(p + ' renders guild posts', read(p).includes('listGuildPosts'))
check('/community/today renders the Today page with the feed', /export \{ default/.test(read('app/community/(codex)/today/page.tsx')))
const copy = [ui, loader, read('app/community/(codex)/today/page.tsx')].join('\n')
check('no user-facing "Codex" wording in guild posts UI', !/Codex/.test(ui))

console.log(fail ? '\n' + fail + ' failed' : '\nall guild posts checks passed')
process.exit(fail ? 1 : 0)
