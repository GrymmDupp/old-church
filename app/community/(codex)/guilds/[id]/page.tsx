import { notFound } from 'next/navigation'
import { ChatSeen } from '@/components/community/ChatHubClient'
import { page, H1, H2, Card, Facts, muted, link, btn } from '@/components/community/ui'
import { entry, guildName, publicFields, shelvesForGuild } from '@/lib/community/codex'
import { getMyGuilds, RANK_LABEL } from '@/lib/data/community'
import { guildInfo } from '@/lib/community/guild-drive'
import { pdGuild } from '@/lib/community/purple-door'
import { canvaGuildArt } from '@/lib/community/canva-assets'
import Sigil from '@/components/community/Sigil'
import { join, leave } from '../../actions'
import { isBookmarked } from '@/lib/data/pagan-features'
import BookmarkButton from '@/components/community/BookmarkButton'
import { listGuildPosts } from '@/lib/data/guild-posts'
import { GuildRecentPosts } from '@/components/community/GuildPosts'
import HearthFeedClient from '@/components/community/social/HearthFeedClient'
import { listHearthPosts, getMyProfile } from '@/lib/data/social'
import { getViewer } from '@/lib/data/community'
import {
  getProgressionGuild,
  resolveBadgeMotifUrl,
  type RankKey,
} from '@/lib/community/guild-progression'
import { getGuildProgressionSnapshot } from '@/lib/data/guild-badges'
import GuildProgressionLadder from '@/components/community/GuildProgressionLadder'
import WortcunningWednesdaySpotlight from '@/components/community/WortcunningWednesdaySpotlight'
import { wortcunningForGuild } from '@/lib/community/wortcunning-wednesday'

export const dynamic = 'force-dynamic'

export default async function GuildPage({ params }: { params: { id: string } }) {
  const g = entry(params.id)
  if (!g || g.collection !== 'guilds') notFound()
  const [mine, saved, progSnap] = await Promise.all([
    getMyGuilds(),
    isBookmarked('guild', g.id),
    getGuildProgressionSnapshot(g.id),
  ])
  const here = mine.find(m => m.guildId === g.id)
  const isMine = !!here
  const others = mine.filter(m => m.guildId !== g.id)
  const shelves = shelvesForGuild(g.id)
  const guildPosts = await listGuildPosts({ guildSlug: g.id, limit: 3 })
  const info = guildInfo(g.id)
  const pd = pdGuild(g.id)
  const canva = canvaGuildArt(g.id)
  const iconArt = canva?.square ?? pd?.icon ?? info?.art ?? null
  const bannerArt = canva?.banner ?? pd?.banner ?? null
  const bannerWide = canva?.bannerWide ?? null
  const progGuild = getProgressionGuild(g.id)
  const badgeMotifs: Record<string, string> = {}
  if (progGuild) {
    for (const r of progGuild.ranks) {
      badgeMotifs[r.badge.motif_hint] = resolveBadgeMotifUrl(r.badge.motif_hint)
    }
  }
  const currentRankKey: RankKey | null = here ? (here.rank as RankKey) : null
  const wortcunning = wortcunningForGuild(g.id)
  return (
    <main style={page}>
      <p style={muted}><a href="/community/guilds" style={link}>Guilds</a></p>
      <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
        <Sigil name={guildName(g)} art={iconArt} size={110} shape="square" />
        <div style={{ flex: '1 1 320px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <H1>{g.title}</H1>
            <BookmarkButton targetKind="guild" targetId={g.id} saved={saved} returnTo={'/community/guilds/' + g.id} />
          </div>
          <p style={{ margin: 0 }}>{pd?.about ?? pd?.description ?? info?.description ?? g.summary}</p>
          {['guilds-eco-guild', 'guilds-herbalist-guild', 'guilds-forager-guild'].includes(g.id) ? (
            <p style={{ margin: '8px 0 0' }}><a href="/community/garden-network" style={link}>The Community Garden Network →</a> <span style={muted}>Families planting, tending, harvesting, and preserving together across a network of gardens.</span></p>
          ) : null}
          {pd?.weeklyWheel ? <p style={{ margin: '8px 0 0' }}><strong style={{ color: 'var(--accent)' }}>Weekly Wheel:</strong> {pd.weeklyWheel}</p> : null}
          {iconArt ? null : <p style={muted}>Guild sigil art has not been added yet.</p>}
        </div>
      </div>
      {bannerWide ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={bannerWide} alt={guildName(g) + ' Guild banner'} width={1040} height={260} style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 'var(--radius)', margin: '16px 0', border: '1px solid #d4a49644' }} />
      ) : bannerArt ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={bannerArt} alt={guildName(g) + ' Guild banner'} width={1200} height={626} style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 'var(--radius)', margin: '16px 0', border: '1px solid #d4a49644' }} />
      ) : null}
      <Card><Facts items={publicFields(g)} /></Card>
      {pdGuild(g.id)?.links.length ? (
        <>
          <H2>Guild links</H2>
          <ul>{pdGuild(g.id)!.links.map(l => <li key={l.href}><a href={l.href} style={link} target="_blank" rel="noreferrer">{l.label}</a></li>)}</ul>
        </>
      ) : null}
      {info?.charmQuest ? (
        <>
          <H2>Charm Quest</H2>
          <p style={muted}>{info.charmQuest.title}. Outline only: the three charms and what each asks of you.</p>
          {info.charmQuest.charms.map(c => (
            <Card key={c.name} style={{ marginBottom: 10, padding: 14 }}>
              <strong>{c.name}</strong>
              <ol style={{ margin: '6px 0 0' }}>{c.requirements.map(r => <li key={r}>{r}</li>)}</ol>
            </Card>
          ))}
        </>
      ) : null}
      {shelves.length ? (
        <>
          <H2>Shelves this guild studies</H2>
          <ul>{shelves.map(s => <li key={s.id}><a href={'/community/codex/' + s.id} style={link}>{s.name}</a></li>)}</ul>
        </>
      ) : null}
      {g.id === 'guilds-artisan-guild' ? <p>This guild leads <a href="/community/wytchcraft-night" style={link}>WytchCraft Night</a>.</p> : null}
      {(g.id === 'guilds-forager-guild' || g.id === 'guilds-herbalist-guild') ? (
        <Card style={{ borderColor: 'var(--accent)', background: 'var(--raised)' }}>
          <strong>Field Journal:</strong> Keep private sightings and check all 70 toxic look-alike warnings in your{' '}
          <a href="/community/foraging" style={{ ...link, fontWeight: 600 }}>Personal Foraging Log →</a>
        </Card>
      ) : null}
      <Card style={{ borderColor: 'var(--accent)', background: 'var(--raised)' }}>
        <strong>Learn &amp; Grow:</strong> Follow the 4-tier craft-guild ladder (Seeker → Apprentice → Journeyman → Master), self-paced Compendium lessons, reflections, and safety checks in{' '}
        <a href={'/community/guilds/' + g.id + '/learn'} style={{ ...link, fontWeight: 700 }}>{guildName(g)} Learning Hub →</a>
      </Card>
      {wortcunning ? <WortcunningWednesdaySpotlight feature={wortcunning} variant="compact" guildSlug={g.id} /> : null}
      {progGuild && progSnap ? (
        <GuildProgressionLadder
          guild={progGuild}
          badgeMotifs={badgeMotifs}
          topicHrefs={progSnap.topicHrefs}
          curriculumLessonIdsBySlug={progSnap.curriculumLessonIdsBySlug}
          initialCompletedLessonSlugs={progSnap.completedLessonSlugs}
          initialTaskCompletions={progSnap.taskCompletions}
          initialEarnedBadges={progSnap.earnedBadges}
          bosEntries={progSnap.bosEntries}
          migrationPending={progSnap.migrationPending}
          isJoined={isMine}
          currentRankKey={currentRankKey}
        />
      ) : null}
      {g.id === 'guilds-ancestor-guild' ? (
        <Card style={{ borderColor: 'var(--accent)', background: 'var(--raised)' }}>
          <strong>Free Ancestor Core:</strong> Explore place-history archives, guided historian prompts, and your private Ancestor Altar &amp; Remembrance Dates in{' '}
          <a href="/community/ancestors" style={{ ...link, fontWeight: 700 }}>Ancestors &amp; Place-History Research →</a>
        </Card>
      ) : null}
      {g.id === 'guilds-divination-guild' ? (
        <Card style={{ borderColor: 'var(--accent)', background: 'var(--raised)' }}>
          <strong>Drawing Table:</strong> Pull a daily card, three-card spread, or Elder Futhark rune cast in{' '}
          <a href="/community/divination" style={{ ...link, fontWeight: 600 }}>Tarot &amp; Rune Draw →</a>
        </Card>
      ) : null}
      {await (async () => {
        const [gv, gMe, hallPosts] = await Promise.all([
          getViewer(),
          getMyProfile(),
          listHearthPosts({ guildSlug: g.id, limit: 25 }),
        ])
        return (
          <section id="guild-hall" style={{ scrollMarginTop: 96, marginTop: 24 }}>
            <ChatSeen userId={gv.kind === 'member' ? gv.userId : 'mock-community-user'} room={'guild:' + g.id} />
            <H2>{guildName(g)} Guild Hall Discussion</H2>
            <p style={muted}>
              Talk shop, share study notes, ask questions, and connect with fellow {guildName(g)} Guild members right here. Posts tagged to this guild also appear in The Hearth.
            </p>
            <HearthFeedClient
              initialPosts={hallPosts}
              currentUserId={gv.kind === 'member' ? gv.userId : null}
              isAdmin={gv.kind === 'member' && gv.role === 'admin'}
              isMuted={Boolean(gMe?.isMuted)}
              lockedGuildSlug={g.id}
              showFilters={false}
              composerPlaceholder={'Start a conversation in the ' + guildName(g) + ' Guild Hall…'}
            />
          </section>
        )
      })()}
      <GuildRecentPosts posts={guildPosts.posts} demo={guildPosts.demo} guildSlug={g.id} />

      <H2>Membership</H2>
      {isMine ? (
        <form action={leave}>
          <input type="hidden" name="guildId" value={g.id} />
          <p>You are in the {guildName(g)} Guild as {RANK_LABEL[here!.rank]}.</p>
          <button type="submit" style={{ ...btn, background: 'var(--surface)', color: 'var(--accent)', border: '1px solid var(--accent)' }}>Leave this guild</button>
        </form>
      ) : (
        <form action={join}>
          <input type="hidden" name="guildId" value={g.id} />
          <p>{others.length ? 'You are also in ' + others.map(m => m.guildName).join(', ') + '. ' : ''}Join a guild when you are ready to be taught; you may belong to more than one. You join as a Seeker; rank is confirmed by the Elder Guild.</p>
          <button type="submit" style={btn}>Join {guildName(g)} as a Seeker</button>
        </form>
      )}
    </main>
  )
}
