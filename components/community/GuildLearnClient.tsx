'use client'

import { useState } from 'react'
import { Card, H2, btn, muted, link } from '@/components/community/ui'
import type {
  GuildCurriculumDef,
  ResolvedCodexLink,
} from '@/lib/community/guild-curriculum'
import {
  RANK_TO_TIER,
  TIER_SHORT_LABEL,
  seekerCycleStatus,
  TOXIC_PLANTS_COUNT,
} from '@/lib/community/guild-curriculum'
import type {
  LessonProgressItem,
  GuildContributionItem,
  GuildAdvancementItem,
  ContributionKind,
} from '@/lib/data/guild-progression'
import type { GuildRank } from '@/lib/data/community'

type Props = {
  curriculum: GuildCurriculumDef
  guildDisplayName: string
  membership: { guildId: string; rank: GuildRank; joinedAt: string } | null
  initialProgress: Record<string, LessonProgressItem>
  initialContributions: GuildContributionItem[]
  initialAdvancements: GuildAdvancementItem[]
  codexLinks: Record<string, ResolvedCodexLink>
  zineLinks: Record<string, { id: string; title: string; href: string }>
  canReviewThisGuild: boolean
}

const CONTRIB_KINDS: { value: ContributionKind; label: string }[] = [
  { value: 'weekly_focus', label: 'Weekly Wheel Feature' },
  { value: 'ezine', label: 'Purple Door eZine Piece' },
  { value: 'event_help', label: 'Event / Gathering Help' },
  { value: 'philanthropy', label: 'Philanthropy / Community Care' },
  { value: 'mentoring', label: 'Mentoring / Class Facilitation' },
]

export default function GuildLearnClient({
  curriculum,
  guildDisplayName,
  membership,
  initialProgress,
  initialContributions,
  initialAdvancements,
  codexLinks,
  zineLinks,
  canReviewThisGuild,
}: Props) {
  const [progress, setProgress] = useState<Record<string, LessonProgressItem>>(initialProgress)
  const [contributions, setContributions] = useState<GuildContributionItem[]>(initialContributions)
  const [advancements, setAdvancements] = useState<GuildAdvancementItem[]>(initialAdvancements)
  const [activeTier, setActiveTier] = useState<number>(membership ? RANK_TO_TIER[membership.rank] : 0)

  // Per-lesson interactive state
  const [reflections, setReflections] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {}
    for (const [lid, p] of Object.entries(initialProgress)) {
      if (p.reflectionText) init[lid] = p.reflectionText
    }
    return init
  })
  const [answers, setAnswers] = useState<Record<string, Record<string, number>>>({})
  const [lessonMsg, setLessonMsg] = useState<Record<string, { ok: boolean; text: string }>>({})
  const [savingLesson, setSavingLesson] = useState<string | null>(null)

  // Contribution form
  const [cKind, setCKind] = useState<ContributionKind>('weekly_focus')
  const [cTitle, setCTitle] = useState('')
  const [cDesc, setCDesc] = useState('')
  const [cLink, setCLink] = useState('')
  const [cMsg, setCMsg] = useState<string | null>(null)
  const [cSaving, setCSaving] = useState(false)

  // Advancement form
  const currentTier = membership ? RANK_TO_TIER[membership.rank] : 0
  const [advTier, setAdvTier] = useState<number>(Math.min(3, currentTier + 1))
  const [advNote, setAdvNote] = useState('')
  const [advMsg, setAdvMsg] = useState<string | null>(null)
  const [advSaving, setAdvSaving] = useState(false)

  const cycle = seekerCycleStatus(membership?.joinedAt)
  const totalLessons = curriculum.tracks.reduce((acc, t) => acc + t.lessons.length, 0)
  const completedLessons = curriculum.tracks.reduce(
    (acc, t) => acc + t.lessons.filter(l => Boolean(progress[l.id]?.completedAt)).length,
    0,
  )

  const safetyLessons = curriculum.tracks.flatMap(t => t.lessons.filter(l => l.isSafetyCheck))
  const safetyComplete = safetyLessons.every(l => Boolean(progress[l.id]?.completedAt))

  async function handleSaveLesson(lessonId: string, markComplete: boolean) {
    setSavingLesson(lessonId)
    setLessonMsg(prev => ({ ...prev, [lessonId]: { ok: true, text: 'Saving…' } }))
    try {
      const res = await fetch('/api/community/guilds/' + encodeURIComponent(curriculum.guildId) + '/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lessonId,
          reflectionText: reflections[lessonId] ?? '',
          answers: answers[lessonId],
          markComplete,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setLessonMsg(prev => ({ ...prev, [lessonId]: { ok: false, text: data.error || 'Could not save.' } }))
      } else {
        if (data.item) setProgress(prev => ({ ...prev, [lessonId]: data.item }))
        const quizNote = data.quizResult
          ? ' Score: ' + data.quizResult.score + '% (' + data.quizResult.correct + '/' + data.quizResult.total + ').'
          : ''
        setLessonMsg(prev => ({
          ...prev,
          [lessonId]: { ok: true, text: (markComplete ? 'Lesson completed!' : 'Private reflection saved.') + quizNote },
        }))
      }
    } catch {
      setLessonMsg(prev => ({ ...prev, [lessonId]: { ok: false, text: 'The connection was interrupted while saving. Please check your internet connection and try again.' } }))
    } finally {
      setSavingLesson(null)
    }
  }

  async function handleSubmitContribution(e: React.FormEvent) {
    e.preventDefault()
    setCSaving(true)
    setCMsg(null)
    try {
      const res = await fetch('/api/community/guilds/' + encodeURIComponent(curriculum.guildId) + '/contributions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: cKind, tierLevel: 2, title: cTitle, description: cDesc, link: cLink || null }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setCMsg(data.error || 'Could not submit contribution.')
      } else {
        if (data.item) setContributions(prev => [data.item, ...prev])
        setCTitle('')
        setCDesc('')
        setCLink('')
        setCMsg('Contribution submitted for Guild Leader / Elder review.')
      }
    } catch {
      setCMsg('The connection was interrupted while submitting. Please check your internet connection and try again.')
    } finally {
      setCSaving(false)
    }
  }

  async function handleRequestAdvancement(e: React.FormEvent) {
    e.preventDefault()
    setAdvSaving(true)
    setAdvMsg(null)
    try {
      const res = await fetch('/api/community/guilds/' + encodeURIComponent(curriculum.guildId) + '/advancement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toTier: advTier, note: advNote }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setAdvMsg(data.error || 'Could not submit advancement request.')
      } else {
        if (data.item) setAdvancements(prev => [data.item, ...prev])
        setAdvNote('')
        setAdvMsg('Advancement request submitted. A Guild Leader or Elder will review it.')
      }
    } catch {
      setAdvMsg('The connection was interrupted while submitting. Please check your internet connection and try again.')
    } finally {
      setAdvSaving(false)
    }
  }

  async function handleWithdrawAdvancement(id: string) {
    const res = await fetch(
      '/api/community/guilds/' + encodeURIComponent(curriculum.guildId) + '/advancement?requestId=' + encodeURIComponent(id),
      { method: 'DELETE' },
    )
    if (res.ok) setAdvancements(prev => prev.filter(a => a.id !== id))
  }

  const visibleTracks = curriculum.tracks.filter(t => t.tierLevel === activeTier)

  return (
    <div>
      {/* Open-Access & Special Structure Banner */}
      <Card style={{ background: 'var(--raised)', borderColor: 'var(--accent)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ flex: '1 1 360px' }}>
            <strong style={{ color: 'var(--accent)' }}>Open-Access Learning Path:</strong>{' '}
            Everyone can enjoy all of The Purple Door Compendium. Guild ranks simply celebrate your studies, your care for safety, and your guidance of others.
            <p style={{ ...muted, margin: '6px 0 0' }}>{curriculum.structureNote}</p>
          </div>
          {canReviewThisGuild ? (
            <a href="/community/guilds/review" style={{ ...btn, textDecoration: 'none', fontSize: 14 }}>
              Open Leader Review Queue →
            </a>
          ) : null}
        </div>
      </Card>

      {/* Witchling & Elder special notices */}
      {curriculum.specialStructure === 'witchling_family' ? (
        <Card style={{ borderColor: '#8b5cf6', background: 'var(--surface)' }}>
          <strong>Parent / Guardian-Managed Youth Path (Ages 3–13):</strong>
          <ul style={{ margin: '8px 0 0', paddingLeft: 20 }}>
            <li><strong>Little Sprouts (Ages 3–6):</strong> Parent-led sensory play, flame-free altars, seasonal crafts, kindness.</li>
            <li><strong>Young Explorers (Ages 7–11):</strong> Supervised nature/moon journals, windowsill culinary herbs, basic plant safety.</li>
            <li><strong>Older Children (Ages 12–13):</strong> Creative journals, kindness &amp; consent, and helping with family Sabbats.</li>
          </ul>
          <p style={{ ...muted, margin: '8px 0 0' }}>
            <strong>No self-serve minor accounts:</strong> All Witchling tracking stays strictly private on an adult parent/guardian account. Teens ages 14–17 have their own moderated youth group: <a href="/community/guilds/teen-seekers" style={{ ...link, fontWeight: 600 }}>Teen Seekers →</a>
          </p>
        </Card>
      ) : null}

      {curriculum.specialStructure === 'elder_council' ? (
        <Card style={{ borderColor: '#8b5cf6', background: 'var(--surface)' }}>
          <strong>Elder Guild Council &amp; Mentorship Archive:</strong>{' '}
          The Elder Guild is not a self-serve Seeker-to-Master ladder. All 13 Elder Wisdom entries are freely readable here, while Council service is by invitation and confirmation by the Elder Council or Gussy &amp; Grymm.
        </Card>
      ) : null}

      {curriculum.specialStructure === 'safety_required' ? (
        <Card style={{ borderColor: safetyComplete ? '#16a34a' : '#b91c1c', background: 'var(--surface)' }}>
          <strong style={{ color: safetyComplete ? '#15803d' : '#b91c1c' }}>
            {safetyComplete ? '✓ Toxic-Plant Safety Check Completed' : '⚠ Toxic-Plant Safety Check Required Before Preparation Lessons'}
          </strong>
          <p style={{ margin: '6px 0 0', fontSize: 14 }}>
            Grounded in all <strong>{TOXIC_PLANTS_COUNT} toxic/baneful plant warnings</strong> in the Compendium. Complete the Apprentice Safety Check (100% score) before crafting infusions, salves, or wild harvests.
          </p>
        </Card>
      ) : null}

      {/* Current Rank & 28-Day Seeker Cycle Card */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <div>
            <div style={muted}>Your Status in {guildDisplayName}</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--accent)', marginTop: 2 }}>
              {membership ? TIER_SHORT_LABEL[RANK_TO_TIER[membership.rank]] : 'Exploring (Not yet joined)'}
            </div>
            <div style={{ ...muted, marginTop: 4 }}>
              {completedLessons} of {totalLessons} lessons completed · Reflections are strictly private to you.
            </div>
          </div>
          {membership ? (
            <div style={{ minWidth: 230, flex: '0 1 300px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <strong>28-Day Seeker Full Cycle</strong>
                <span>{cycle.complete ? 'Complete (28/28 days)' : cycle.daysElapsed + ' / 28 days'}</span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={cycle.daysElapsed}
                aria-valuemin={0}
                aria-valuemax={28}
                aria-label="28-day Seeker cycle progress"
                style={{ height: 8, background: 'var(--raised)', borderRadius: 999, overflow: 'hidden', marginTop: 6 }}
              >
                <div style={{ width: Math.round((cycle.daysElapsed / 28) * 100) + '%', height: '100%', background: 'var(--accent)' }} />
              </div>
              <div style={{ ...muted, fontSize: 12, marginTop: 4 }}>
                {cycle.complete
                  ? 'One full lunar cycle honored — ready for Apprentice lessons anytime.'
                  : cycle.daysRemaining + ' day(s) remaining in your opening 28-day cycle.'}
              </div>
            </div>
          ) : (
            <a href={'/community/guilds/' + curriculum.guildId} style={{ ...btn, textDecoration: 'none' }}>
              Join Guild as Seeker →
            </a>
          )}
        </div>
      </Card>

      {/* 4-Tier Ladder Tabs */}
      <H2>4-Tier Craft-Guild Ladder</H2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, marginBottom: 18 }}>
        {curriculum.tiers.map(t => {
          const tierTracks = curriculum.tracks.filter(tr => tr.tierLevel === t.tierLevel)
          const tierTotal = tierTracks.reduce((a, tr) => a + tr.lessons.length, 0)
          const tierDone = tierTracks.reduce((a, tr) => a + tr.lessons.filter(l => Boolean(progress[l.id]?.completedAt)).length, 0)
          const isSelected = activeTier === t.tierLevel
          const isCurrent = membership ? RANK_TO_TIER[membership.rank] === t.tierLevel : false
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTier(t.tierLevel)}
              style={{
                textAlign: 'left',
                padding: 14,
                borderRadius: 'var(--radius)',
                border: isSelected ? '2px solid var(--accent)' : '1px solid var(--border)',
                background: isSelected ? 'var(--raised)' : 'var(--surface)',
                color: 'var(--fg)',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--accent)' }}>
                  Tier {t.tierLevel + 1}
                </span>
                {isCurrent ? (
                  <span style={{ fontSize: 11, background: 'var(--accent)', color: '#1e0c23', padding: '2px 7px', borderRadius: 999 }}>
                    Current
                  </span>
                ) : null}
              </div>
              <div style={{ fontWeight: 700, marginTop: 4 }}>{t.name}</div>
              <div style={{ ...muted, fontSize: 13, marginTop: 4 }}>{t.description}</div>
              <div style={{ fontSize: 12, marginTop: 8, fontWeight: 600 }}>
                {tierDone}/{tierTotal} lessons complete
                {t.requiresLeaderSignoff ? ' · Sign-off required' : ' · Self-paced'}
              </div>
            </button>
          )
        })}
      </div>

      {/* Active Tier Lessons */}
      {visibleTracks.map(track => (
        <section key={track.id} style={{ marginBottom: 24 }}>
          <H2>{track.title}</H2>
          <p style={{ ...muted, marginTop: 0 }}>{track.summary}</p>
          {track.lessons.map((lesson, idx) => {
            const prog = progress[lesson.id]
            const isDone = Boolean(prog?.completedAt)
            const msg = lessonMsg[lesson.id]
            return (
              <Card
                key={lesson.id}
                style={{
                  borderColor: lesson.isSafetyCheck ? '#b91c1c' : isDone ? '#16a34a' : undefined,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: lesson.isSafetyCheck ? '#b91c1c' : 'var(--accent)' }}>
                      Lesson {idx + 1} {lesson.isSafetyCheck ? '· REQUIRED SAFETY CHECK' : ''}
                    </div>
                    <h3 style={{ margin: '4px 0 8px' }}>{lesson.title}</h3>
                  </div>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: isDone ? '#dcfce7' : 'var(--raised)',
                      color: isDone ? '#166534' : 'var(--muted)',
                    }}
                  >
                    {isDone ? '✓ Completed' : 'In progress'}
                    {prog?.quizScore !== null && prog?.quizScore !== undefined ? ' · Quiz ' + prog.quizScore + '%' : ''}
                  </span>
                </div>

                <p style={{ marginTop: 0, lineHeight: 1.6 }}>{lesson.bodyMd}</p>

                {/* Linked Compendium Entries */}
                {lesson.codexEntryIds.length > 0 ? (
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Compendium Readings:</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {lesson.codexEntryIds.map(cid => {
                        const info = codexLinks[cid]
                        if (!info) return null
                        return (
                          <a
                            key={cid}
                            href={info.href}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              padding: '5px 10px',
                              borderRadius: 8,
                              border: info.toxic ? '1px solid #b91c1c' : '1px solid var(--border)',
                              background: info.toxic ? '#fef2f2' : 'var(--raised)',
                              color: info.toxic ? '#991b1b' : 'var(--fg)',
                              textDecoration: 'none',
                              fontSize: 13,
                            }}
                          >
                            <span>{info.title}</span>
                            {info.toxic ? <strong style={{ fontSize: 11 }}>⚠ Toxic</strong> : null}
                            {info.culturalCareNotice ? <span style={{ fontSize: 11, color: 'var(--accent)' }}>✦ Cultural Care</span> : null}
                          </a>
                        )
                      })}
                    </div>
                  </div>
                ) : null}

                {/* Linked eZine Issues */}
                {lesson.ezineArticleIds.length > 0 ? (
                  <div style={{ marginBottom: 14, fontSize: 13 }}>
                    <strong>eZine Reading:</strong>{' '}
                    {lesson.ezineArticleIds.map((zid, i) => {
                      const z = zineLinks[zid]
                      if (!z) return null
                      return (
                        <span key={zid}>
                          {i ? ' · ' : ''}
                          <a href={z.href} style={link}>Purple Door eZine — {z.title}</a>
                        </span>
                      )
                    })}
                  </div>
                ) : null}

                {/* Interactive Quiz / Safety Check */}
                {lesson.quiz.length > 0 ? (
                  <div style={{ marginBottom: 14, padding: 12, borderRadius: 8, background: 'var(--raised)' }}>
                    <div style={{ fontWeight: 700, marginBottom: 8 }}>
                      {lesson.isSafetyCheck ? 'Safety Check (100% required to pass)' : 'Knowledge Check (70% to pass)'}
                    </div>
                    {lesson.quiz.map((q, qi) => (
                      <fieldset key={q.id} style={{ border: 'none', padding: 0, margin: '0 0 12px' }}>
                        <legend style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>
                          {qi + 1}. {q.question}
                        </legend>
                        {q.choices.map((ch, ci) => {
                          const checked = answers[lesson.id]?.[q.id] === ci
                          return (
                            <label key={ci} style={{ display: 'block', fontSize: 14, marginBottom: 4, cursor: 'pointer' }}>
                              <input
                                type="radio"
                                name={'q-' + q.id}
                                checked={checked}
                                onChange={() =>
                                  setAnswers(prev => ({
                                    ...prev,
                                    [lesson.id]: { ...(prev[lesson.id] ?? {}), [q.id]: ci },
                                  }))
                                }
                                style={{ marginRight: 8 }}
                              />
                              {ch}
                            </label>
                          )
                        })}
                        {prog?.quizScore !== null && prog?.quizScore !== undefined ? (
                          <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                            <em>Note:</em> {q.explanation}
                          </div>
                        ) : null}
                      </fieldset>
                    ))}
                  </div>
                ) : null}

                {/* Private Reflection Box */}
                {lesson.reflectionPrompt ? (
                  <div style={{ marginBottom: 12 }}>
                    <label htmlFor={'ref-' + lesson.id} style={{ display: 'block', fontWeight: 600, fontSize: 14, marginBottom: 4 }}>
                      Private Reflection: <span style={{ fontWeight: 400 }}>{lesson.reflectionPrompt}</span>
                    </label>
                    <textarea
                      id={'ref-' + lesson.id}
                      rows={3}
                      value={reflections[lesson.id] ?? ''}
                      onChange={e => setReflections(prev => ({ ...prev, [lesson.id]: e.target.value }))}
                      placeholder="Saved privately to your own progress log (never visible to admins or other members)…"
                      style={{
                        width: '100%',
                        padding: 10,
                        borderRadius: 8,
                        border: '1px solid var(--border)',
                        background: 'var(--surface)',
                        color: 'var(--fg)',
                        fontFamily: 'inherit',
                        fontSize: 14,
                      }}
                    />
                  </div>
                ) : null}

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    disabled={savingLesson === lesson.id}
                    onClick={() => handleSaveLesson(lesson.id, true)}
                    style={btn}
                  >
                    {lesson.isSafetyCheck ? 'Submit Safety Check & Mark Complete' : isDone ? 'Update & Keep Complete' : 'Mark Lesson Complete'}
                  </button>
                  <button
                    type="button"
                    disabled={savingLesson === lesson.id}
                    onClick={() => handleSaveLesson(lesson.id, false)}
                    style={{ ...btn, background: 'var(--surface)', color: 'var(--accent)', border: '1px solid var(--accent)' }}
                  >
                    Save Draft Reflection
                  </button>
                  {msg ? (
                    <span style={{ fontSize: 13, color: msg.ok ? '#15803d' : '#b91c1c', fontWeight: 600 }}>{msg.text}</span>
                  ) : null}
                </div>
              </Card>
            )
          })}
        </section>
      ))}

      {/* Practical Guild Contributions */}
      <H2>Practical Guild Contributions (Journeyman &amp; Master Path)</H2>
      <Card>
        <p style={{ marginTop: 0, ...muted }}>
          Share a Weekly Wheel feature, Purple Door eZine piece, gathering/event help, philanthropy action, or mentoring contribution for Guild Leader / Elder review.
        </p>
        <form onSubmit={handleSubmitContribution} style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            <label style={{ fontSize: 14 }}>
              Contribution Type
              <select
                value={cKind}
                onChange={e => setCKind(e.target.value as ContributionKind)}
                style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
              >
                {CONTRIB_KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 14 }}>
              Title
              <input
                required
                value={cTitle}
                onChange={e => setCTitle(e.target.value)}
                placeholder="e.g., Spring Nettle Safety Note for Folklore Friday"
                style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
              />
            </label>
          </div>
          <label style={{ fontSize: 14 }}>
            Description
            <textarea
              required
              rows={3}
              value={cDesc}
              onChange={e => setCDesc(e.target.value)}
              placeholder="Describe what you created, led, or contributed…"
              style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
            />
          </label>
          <label style={{ fontSize: 14 }}>
            Optional Link (https://…)
            <input
              type="url"
              value={cLink}
              onChange={e => setCLink(e.target.value)}
              placeholder="https://…"
              style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
            />
          </label>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="submit" disabled={cSaving} style={btn}>Submit Contribution</button>
            {cMsg ? <span style={{ fontSize: 14, color: 'var(--accent)' }}>{cMsg}</span> : null}
          </div>
        </form>

        {contributions.length > 0 ? (
          <div style={{ marginTop: 16 }}>
            <strong>Your Submitted Contributions</strong>
            <ul style={{ paddingLeft: 18, marginTop: 8 }}>
              {contributions.map(c => (
                <li key={c.id} style={{ marginBottom: 8 }}>
                  <strong>{c.title}</strong> ({c.kind}) — <em>{c.status}</em>
                  {c.reviewerNote ? <div style={muted}>Reviewer note: {c.reviewerNote}</div> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>

      {/* Advancement Request */}
      <H2>Request Rank Advancement</H2>
      <Card>
        <p style={{ marginTop: 0, ...muted }}>
          Apprentice and Journeyman (Guild Leader) advancements are reviewed by a Guild Leader or Elder/Admin. Master advancements require Elder Guild or Gussy &amp; Grymm sign-off.
        </p>
        {currentTier < 3 ? (
          <form onSubmit={handleRequestAdvancement} style={{ display: 'grid', gap: 10 }}>
            <label style={{ fontSize: 14 }}>
              Target Rank
              <select
                value={advTier}
                onChange={e => setAdvTier(Number(e.target.value))}
                style={{ display: 'block', width: '100%', maxWidth: 340, padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
              >
                {[1, 2, 3].filter(t => t > currentTier).map(t => (
                  <option key={t} value={t}>{TIER_SHORT_LABEL[t]}</option>
                ))}
              </select>
            </label>
            <label style={{ fontSize: 14 }}>
              Note for your Guild Leader / Elder
              <textarea
                rows={2}
                value={advNote}
                onChange={e => setAdvNote(e.target.value)}
                placeholder="Share a short summary of your cycle, completed lessons, or contributions…"
                style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
              />
            </label>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <button type="submit" disabled={advSaving} style={btn}>Request Advancement</button>
              {advMsg ? <span style={{ fontSize: 14, color: 'var(--accent)' }}>{advMsg}</span> : null}
            </div>
          </form>
        ) : (
          <p style={{ fontWeight: 600 }}>You hold Master rank in {guildDisplayName}.</p>
        )}

        {advancements.length > 0 ? (
          <div style={{ marginTop: 16 }}>
            <strong>Your Advancement Requests</strong>
            <ul style={{ paddingLeft: 18, marginTop: 8 }}>
              {advancements.map(a => (
                <li key={a.id} style={{ marginBottom: 8 }}>
                  <strong>{TIER_SHORT_LABEL[a.fromTier ?? 0]} → {TIER_SHORT_LABEL[a.toTier ?? 1]}</strong> — <em>{a.status}</em>
                  {a.note ? <div style={muted}>Note: {a.note}</div> : null}
                  {a.status === 'pending' ? (
                    <button
                      type="button"
                      onClick={() => handleWithdrawAdvancement(a.id)}
                      style={{ marginTop: 4, fontSize: 12, background: 'none', border: 'none', color: '#b91c1c', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}
                    >
                      Withdraw pending request
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>
    </div>
  )
}
