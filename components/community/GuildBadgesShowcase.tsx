'use client'

import { useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { Card, link, muted } from '@/components/community/ui'
import type { BadgeTier, FlatBadgeDef } from '@/lib/community/guild-progression'
import type { GuildMemberBadgeRecord } from '@/lib/data/guild-badges'

type Props = {
  badges: FlatBadgeDef[]
  earnedBadges: Record<string, GuildMemberBadgeRecord>
  migrationPending: boolean
  counts: {
    guilds: number
    rankBadges: number
    crossGuildBadges: number
    totalBadges: number
  }
}

const TIER_FILTERS: { key: 'all' | BadgeTier; label: string; color: string }[] = [
  { key: 'all', label: 'All Tiers', color: '#d4a496' },
  { key: 'milestone', label: 'Cross-Guild', color: '#d4a496' },
  { key: 'seeker', label: 'Seeker', color: '#cbbdd0' },
  { key: 'apprentice', label: 'Apprentice', color: '#d4a496' },
  { key: 'journeyman', label: 'Journeyman', color: '#8f5b52' },
  { key: 'master', label: 'Master', color: '#746b8e' },
]

const headingStyle: CSSProperties = {
  fontFamily: 'var(--font-display)',
  letterSpacing: '0.02em',
  WebkitTextStroke: '0.35px currentColor',
  margin: '0 0 8px',
}

export default function GuildBadgesShowcase({ badges, earnedBadges, migrationPending, counts }: Props) {
  const [tierFilter, setTierFilter] = useState<'all' | BadgeTier>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'earned' | 'available'>('all')

  const earnedCount = useMemo(
    () => badges.filter(b => Boolean(earnedBadges[b.slug])).length,
    [badges, earnedBadges],
  )

  const filtered = useMemo(() => {
    return badges.filter(b => {
      if (tierFilter !== 'all' && b.tier !== tierFilter) return false
      const isEarned = Boolean(earnedBadges[b.slug])
      if (statusFilter === 'earned' && !isEarned) return false
      if (statusFilter === 'available' && isEarned) return false
      return true
    })
  }, [badges, earnedBadges, tierFilter, statusFilter])

  const milestoneBadges = filtered.filter(b => b.tier === 'milestone')
  const rankBadges = filtered.filter(b => b.tier !== 'milestone')

  return (
    <div>
      {/* Summary Strip */}
      <Card style={{ borderColor: '#d4a49666', background: 'var(--raised)', padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <strong style={{ color: '#d4a496', fontSize: 16 }}>
              {earnedCount} of {counts.totalBadges} Badges Earned
            </strong>
            <div style={{ ...muted, color: '#f2e8eb', fontSize: 13.5, WebkitTextStroke: '0.25px currentColor' }}>
              {counts.rankBadges} rank badges across {counts.guilds} guilds + {counts.crossGuildBadges} cross-guild milestones.
            </div>
          </div>
          <div style={{ fontSize: 13.5, color: '#f2e8eb', maxWidth: 420, WebkitTextStroke: '0.25px currentColor' }}>
            Badges honor study, safety readiness, and stewardship. <strong>Nothing in The Purple Door Compendium is ever locked behind badges or ranks.</strong>
          </div>
        </div>
      </Card>

      {migrationPending ? (
        <Card style={{ borderColor: '#d4a49644', background: 'var(--surface)', padding: 12 }}>
          <span style={{ ...muted, fontSize: 13 }}>
            Preview mode: all {counts.totalBadges} available badges are waiting for you to explore. We’ll start recording the badges you earn as soon as this feature is ready.
          </span>
        </Card>
      ) : null}

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {TIER_FILTERS.map(tf => {
            const active = tierFilter === tf.key
            return (
              <button
                key={tf.key}
                type="button"
                onClick={() => setTierFilter(tf.key)}
                style={{
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  fontSize: 13.5,
                  padding: '5px 12px',
                  WebkitTextStroke: '0.25px currentColor',
                  borderRadius: 999,
                  border: '1px solid ' + (active ? tf.color : 'var(--line)'),
                  background: active ? tf.color + '28' : 'var(--surface)',
                  color: active ? tf.color : '#ede2e7',
                }}
              >
                {tf.label}
              </button>
            )
          })}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['all', 'earned', 'available'] as const).map(st => {
            const active = statusFilter === st
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                style={{
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  fontSize: 13,
                  padding: '5px 12px',
                  borderRadius: 999,
                  border: '1px solid ' + (active ? '#d4a496' : 'var(--line)'),
                  background: active ? '#8f5b52' : 'var(--surface)',
                  color: active ? '#fcf4f3' : '#ede2e7',
                  textTransform: 'capitalize',
                }}
              >
                {st}
              </button>
            )
          })}
        </div>
      </div>

      {/* Cross-Guild Milestone Badges */}
      {milestoneBadges.length > 0 ? (
        <section style={{ marginBottom: 28 }}>
          <h2 style={{ ...headingStyle, fontSize: 24, color: '#d4a496' }}>Cross-Guild Milestones</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
            {milestoneBadges.map(b => {
              const earned = earnedBadges[b.slug]
              return (
                <Card
                  key={b.slug}
                  style={{
                    marginBottom: 0,
                    padding: 16,
                    borderColor: earned ? b.tierColor : b.tierColor + '55',
                    background: earned ? 'var(--raised)' : 'var(--surface)',
                    display: 'flex',
                    gap: 14,
                    alignItems: 'flex-start',
                  }}
                >
                  <div
                    style={{
                      flex: b.motifUrl.includes('moon-cycle-strip') ? '0 0 118px' : '0 0 68px',
                      width: b.motifUrl.includes('moon-cycle-strip') ? 118 : 68,
                      height: 68,
                      borderRadius: 12,
                      border: '1px solid ' + b.tierColor,
                      background: 'rgba(20, 14, 24, 0.5)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 6,
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={b.motifUrl}
                      alt={b.name}
                      width={b.motifUrl.includes('moon-cycle-strip') ? 104 : 54}
                      height={54}
                      loading="lazy"
                      style={{ width: b.motifUrl.includes('moon-cycle-strip') ? 104 : 54, height: 54, objectFit: 'contain', opacity: earned ? 1 : 0.92 }}
                    />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.07em', color: b.tierColor }}>
                      {earned ? '★ Earned Milestone' : 'Cross-Guild Milestone'}
                    </div>
                    <strong style={{ display: 'block', fontSize: 15, marginTop: 2 }}>{b.name}</strong>
                    <p style={{ ...muted, fontSize: 13, color: '#f2e8eb', margin: '4px 0', WebkitTextStroke: '0.22px currentColor' }}>{b.description}</p>
                    <div style={{ fontSize: 12, color: 'var(--fg)', opacity: 0.85 }}>{b.earnRule}</div>
                  </div>
                </Card>
              )
            })}
          </div>
        </section>
      ) : null}

      {/* 16-Guild Rank Badges */}
      {rankBadges.length > 0 ? (
        <section>
          <h2 style={{ ...headingStyle, fontSize: 24, color: '#d4a496' }}>Guild Rank Badges ({rankBadges.length})</h2>
          <p style={{ ...muted, fontSize: 13, marginTop: -4, marginBottom: 14 }}>
            Seeker (#cbbdd0) → Apprentice (#d4a496) → Journeyman / Guild Leader (#8f5b52) → Master (#746b8e). Elder Council recognition stays invitation-only from Gussy &amp; Grymm.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 12 }}>
            {rankBadges.map(b => {
              const earned = earnedBadges[b.slug]
              return (
                <Card
                  key={b.slug}
                  style={{
                    marginBottom: 0,
                    padding: 14,
                    borderColor: earned ? b.tierColor : 'var(--line)',
                    background: earned ? 'var(--raised)' : 'var(--surface)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <div
                      style={{
                        flex: '0 0 56px',
                        width: 56,
                        height: 56,
                        borderRadius: 10,
                        border: '1px solid ' + b.tierColor,
                        background: 'rgba(20, 14, 24, 0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 4,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={b.motifUrl}
                        alt={b.name}
                        width={46}
                        height={46}
                        loading="lazy"
                        style={{ width: 46, height: 46, objectFit: 'contain', opacity: earned ? 1 : 0.85 }}
                      />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.07em', color: b.tierColor }}>
                        {b.tier === 'journeyman' ? 'Journeyman' : b.tier}
                        {earned ? ' · ★ Earned' : b.isElderCouncilNote ? ' · Invite Only' : b.requiresSignoff ? ' · Sign-Off' : ''}
                      </div>
                      <strong style={{ display: 'block', fontSize: 14.5, lineHeight: 1.25 }}>{b.name}</strong>
                      {b.guildSlug && b.guildName ? (
                        <a href={'/community/guilds/' + b.guildSlug + '#progression'} style={{ ...link, fontSize: 12 }}>
                          {b.guildName} →
                        </a>
                      ) : null}
                    </div>
                  </div>
                  <p style={{ ...muted, fontSize: 13, color: '#f2e8eb', margin: 0, WebkitTextStroke: '0.22px currentColor' }}>{b.description}</p>
                </Card>
              )
            })}
          </div>
        </section>
      ) : null}

      {filtered.length === 0 ? (
        <Card style={{ textAlign: 'center', padding: 28 }}>
          <p style={muted}>We didn’t find any badges for this choice. Try selecting a different filter.</p>
        </Card>
      ) : null}
    </div>
  )
}
