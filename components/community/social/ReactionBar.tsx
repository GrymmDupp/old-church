'use client'
import { useState } from 'react'
import { REACTION_EMOJIS, type ReactionSummary, type ReactionTargetType } from '@/lib/community/social'

export default function ReactionBar({
  targetType,
  targetId,
  targetOwnerId,
  href,
  initial,
  compact = false,
}: {
  targetType: ReactionTargetType
  targetId: string
  targetOwnerId?: string | null
  href?: string | null
  initial?: ReactionSummary
  compact?: boolean
}) {
  const [summary, setSummary] = useState<ReactionSummary>(initial ?? { counts: {}, mine: [] })
  const [busyEmoji, setBusyEmoji] = useState<string | null>(null)

  async function toggle(emoji: string) {
    if (busyEmoji) return
    setBusyEmoji(emoji)
    // Optimistic update
    const wasMine = summary.mine.includes(emoji)
    const prevCount = summary.counts[emoji] ?? 0
    const nextMine = wasMine ? summary.mine.filter(e => e !== emoji) : [...summary.mine, emoji]
    const nextCounts = { ...summary.counts, [emoji]: Math.max(0, prevCount + (wasMine ? -1 : 1)) }
    setSummary({ counts: nextCounts, mine: nextMine })
    try {
      const res = await fetch('/api/community/reactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetType, targetId, emoji, targetOwnerId: targetOwnerId ?? null, href: href ?? null }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.ok && data.summary) {
        setSummary(data.summary)
      } else {
        setSummary(summary)
      }
    } catch {
      setSummary(summary)
    } finally {
      setBusyEmoji(null)
    }
  }

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: compact ? 4 : 6, alignItems: 'center' }} role="group" aria-label="Reactions">
      {REACTION_EMOJIS.map(emoji => {
        const count = summary.counts[emoji] ?? 0
        const active = summary.mine.includes(emoji)
        return (
          <button
            key={emoji}
            type="button"
            onClick={() => toggle(emoji)}
            aria-pressed={active}
            aria-label={'React with ' + emoji + (count ? ' (' + count + ')' : '')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: compact ? '2px 7px' : '4px 10px',
              borderRadius: 999,
              border: '1px solid ' + (active ? '#d4a496' : 'rgba(212, 164, 150, 0.28)'),
              background: active ? 'rgba(143, 91, 82, 0.38)' : 'rgba(42, 21, 49, 0.72)',
              color: active ? '#fcf4f3' : '#cbbdd0',
              fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
              fontSize: compact ? 12 : 13,
              lineHeight: 1.2,
              cursor: 'pointer',
              transition: 'background 140ms ease, border-color 140ms ease',
            }}
          >
            <span aria-hidden="true">{emoji}</span>
            {count > 0 && <span style={{ fontVariantNumeric: 'tabular-nums' }}>{count}</span>}
          </button>
        )
      })}
    </div>
  )
}
