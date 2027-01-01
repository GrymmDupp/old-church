'use client'

import { useState } from 'react'
import { Card, H2, btn, muted, link } from '@/components/community/ui'
import type { GuildContributionItem, GuildAdvancementItem, GuildLeaderItem } from '@/lib/data/guild-progression'
import { TIER_SHORT_LABEL, getGuildCurriculum } from '@/lib/community/guild-curriculum'

type Props = {
  isAdmin: boolean
  initialContributions: GuildContributionItem[]
  initialAdvancements: GuildAdvancementItem[]
  leaders: GuildLeaderItem[]
}

export default function GuildReviewClient({
  isAdmin,
  initialContributions,
  initialAdvancements,
  leaders,
}: Props) {
  const [contributions, setContributions] = useState(initialContributions)
  const [advancements, setAdvancements] = useState(initialAdvancements)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  async function decideContribution(id: string, status: 'approved' | 'needs_changes') {
    setBusyId(id)
    setStatusMsg(null)
    try {
      const res = await fetch('/api/guilds/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'contribution', id, status, note: notes[id] ?? '' }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setStatusMsg(data.error || 'Could not update contribution.')
      } else {
        setContributions(prev =>
          prev.map(c => (c.id === id ? { ...c, status, reviewerNote: notes[id] || c.reviewerNote } : c)),
        )
        setStatusMsg('Contribution marked ' + status + '.')
      }
    } finally {
      setBusyId(null)
    }
  }

  async function decideAdvancement(id: string, decision: 'approved' | 'declined') {
    setBusyId(id)
    setStatusMsg(null)
    try {
      const res = await fetch('/api/guilds/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'advancement', id, decision, note: notes[id] ?? '' }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setStatusMsg(data.error || 'Could not update advancement request.')
      } else {
        setAdvancements(prev =>
          prev.map(a => (a.id === id ? { ...a, status: decision, note: notes[id] || a.note } : a)),
        )
        setStatusMsg(
          decision === 'approved'
            ? 'Advancement approved and member guild rank updated.'
            : 'Advancement request declined with note.',
        )
      }
    } finally {
      setBusyId(null)
    }
  }

  const pendingAdv = advancements.filter(a => a.status === 'pending')
  const decidedAdv = advancements.filter(a => a.status !== 'pending')
  const pendingContrib = contributions.filter(c => c.status === 'submitted')
  const decidedContrib = contributions.filter(c => c.status !== 'submitted')

  return (
    <div>
      {statusMsg ? (
        <Card style={{ borderColor: 'var(--accent)', background: 'var(--raised)' }}>
          <strong>{statusMsg}</strong>
        </Card>
      ) : null}

      <H2>Pending Advancement Requests ({pendingAdv.length})</H2>
      {pendingAdv.length === 0 ? (
        <Card><p style={{ ...muted, margin: 0 }}>No one is waiting to have an advancement request reviewed right now.</p></Card>
      ) : (
        pendingAdv.map(a => {
          const g = getGuildCurriculum(a.guildId)
          const needsAdmin = (a.toTier ?? 1) === 3 && !isAdmin
          return (
            <Card key={a.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong>{a.memberLabel || a.userId.slice(0, 8)}</strong> ·{' '}
                  <a href={'/community/guilds/' + a.guildId + '/learn'} style={link}>{g?.name || a.guildId}</a>
                </div>
                <span style={{ fontWeight: 700, color: 'var(--accent)' }}>
                  {TIER_SHORT_LABEL[a.fromTier ?? 0]} → {TIER_SHORT_LABEL[a.toTier ?? 1]}
                </span>
              </div>
              {a.note ? <p style={{ margin: '8px 0' }}>{a.note}</p> : null}
              <input
                value={notes[a.id] ?? ''}
                onChange={e => setNotes(prev => ({ ...prev, [a.id]: e.target.value }))}
                placeholder="Optional reviewer note…"
                style={{ width: '100%', padding: 8, margin: '8px 0', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
              />
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  disabled={busyId === a.id || needsAdmin}
                  onClick={() => decideAdvancement(a.id, 'approved')}
                  style={btn}
                >
                  Approve &amp; Promote Rank
                </button>
                <button
                  type="button"
                  disabled={busyId === a.id}
                  onClick={() => decideAdvancement(a.id, 'declined')}
                  style={{ ...btn, background: 'var(--surface)', color: '#b91c1c', border: '1px solid #b91c1c' }}
                >
                  Decline
                </button>
                {needsAdmin ? (
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>Master rank requires Elder Council / Admin sign-off.</span>
                ) : null}
              </div>
            </Card>
          )
        })
      )}

      <H2>Submitted Guild Contributions ({pendingContrib.length})</H2>
      {pendingContrib.length === 0 ? (
        <Card><p style={{ ...muted, margin: 0 }}>You’ve reviewed all of the contributions members have sent so far.</p></Card>
      ) : (
        pendingContrib.map(c => {
          const g = getGuildCurriculum(c.guildId)
          return (
            <Card key={c.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <strong>{c.title}</strong>
                <span style={muted}>
                  {c.memberLabel || c.userId.slice(0, 8)} · {g?.name || c.guildId} ({c.kind})
                </span>
              </div>
              <p style={{ margin: '8px 0' }}>{c.description}</p>
              {c.link ? (
                <p style={{ margin: '4px 0' }}>
                  <a href={c.link} target="_blank" rel="noreferrer" style={link}>{c.link}</a>
                </p>
              ) : null}
              <input
                value={notes[c.id] ?? ''}
                onChange={e => setNotes(prev => ({ ...prev, [c.id]: e.target.value }))}
                placeholder="Optional feedback or encouragement…"
                style={{ width: '100%', padding: 8, margin: '8px 0', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
              />
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={busyId === c.id}
                  onClick={() => decideContribution(c.id, 'approved')}
                  style={btn}
                >
                  Approve Contribution
                </button>
                <button
                  type="button"
                  disabled={busyId === c.id}
                  onClick={() => decideContribution(c.id, 'needs_changes')}
                  style={{ ...btn, background: 'var(--surface)', color: 'var(--accent)', border: '1px solid var(--accent)' }}
                >
                  Request Changes
                </button>
              </div>
            </Card>
          )
        })
      )}

      {(decidedAdv.length > 0 || decidedContrib.length > 0) ? (
        <>
          <H2>Recent Decisions</H2>
          <Card>
            <ul style={{ paddingLeft: 18, margin: 0 }}>
              {decidedAdv.slice(0, 15).map(a => (
                <li key={a.id} style={{ marginBottom: 6 }}>
                  Advancement ({a.memberLabel || a.userId.slice(0, 8)}, {getGuildCurriculum(a.guildId)?.name || a.guildId}):{' '}
                  <strong>{a.status}</strong> → {TIER_SHORT_LABEL[a.toTier ?? 1]}
                </li>
              ))}
              {decidedContrib.slice(0, 15).map(c => (
                <li key={c.id} style={{ marginBottom: 6 }}>
                  Contribution “{c.title}” ({c.memberLabel || c.userId.slice(0, 8)}): <strong>{c.status}</strong>
                </li>
              ))}
            </ul>
          </Card>
        </>
      ) : null}

      <H2>Designated Guild Leaders ({leaders.length})</H2>
      <Card>
        {leaders.length === 0 ? (
          <p style={{ ...muted, margin: 0 }}>
            No guild leader reviewers have been assigned yet. The church’s administrators can approve requests for all 16 guilds, and every Journeyman or Master can review requests for their own guild.
          </p>
        ) : (
          <ul style={{ paddingLeft: 18, margin: 0 }}>
            {leaders.map((l, i) => (
              <li key={i}>
                <strong>{l.memberLabel || l.userId.slice(0, 8)}</strong> — {getGuildCurriculum(l.guildId)?.name || l.guildId} ({l.role})
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
