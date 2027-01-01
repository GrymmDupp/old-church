'use client'

import { useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { Card, btn, input, link, muted } from '@/components/community/ui'
import type {
  ProgressionGuild,
  ProgressionRank,
  ProgressionTask,
  RankKey,
  BadgeTier,
} from '@/lib/community/guild-progression'
import type {
  BosEntryOption,
  GuildMemberBadgeRecord,
  GuildTaskCompletionRecord,
} from '@/lib/data/guild-badges'

type Props = {
  guild: ProgressionGuild
  badgeMotifs: Record<string, string>
  topicHrefs: Record<string, string>
  curriculumLessonIdsBySlug: Record<string, string>
  initialCompletedLessonSlugs: string[]
  initialTaskCompletions: Record<string, GuildTaskCompletionRecord>
  initialEarnedBadges: Record<string, GuildMemberBadgeRecord>
  bosEntries: BosEntryOption[]
  migrationPending: boolean
  isJoined: boolean
  currentRankKey: RankKey | null
}

const TIER_COLORS: Record<BadgeTier, string> = {
  seeker: '#cbbdd0',
  apprentice: '#d4a496',
  journeyman: '#8f5b52',
  master: '#746b8e',
  milestone: '#d4a496',
}

const TYPE_LABELS: Record<ProgressionTask['submission_type'], string> = {
  checkbox: 'Self-Check',
  bos_entry: 'Book of Shadows Entry',
  photo_or_note: 'Photo or Note',
  guild_post: 'Guild Post',
  peer_review: 'Peer / Leader Review',
}

const headingStyle: CSSProperties = {
  fontFamily: 'var(--font-display)',
  letterSpacing: '0.02em',
  WebkitTextStroke: '0.35px currentColor',
  margin: 0,
}

function isSafetyTask(guildSlug: string, rankKey: RankKey, taskSlug: string): boolean {
  if ((guildSlug !== 'guilds-herbalist-guild' && guildSlug !== 'guilds-forager-guild') || rankKey !== 'apprentice') {
    return false
  }
  return /safety|toxic|look-?alike/i.test(taskSlug)
}

export default function GuildProgressionLadder({
  guild,
  badgeMotifs,
  topicHrefs,
  curriculumLessonIdsBySlug,
  initialCompletedLessonSlugs,
  initialTaskCompletions,
  initialEarnedBadges,
  bosEntries,
  migrationPending,
  isJoined,
  currentRankKey,
}: Props) {
  const defaultRank = currentRankKey && guild.ranks.some(r => r.rank_slug === currentRankKey)
    ? currentRankKey
    : 'seeker'

  const [selectedRank, setSelectedRank] = useState<RankKey>(defaultRank)
  const [tasks, setTasks] = useState<Record<string, GuildTaskCompletionRecord>>(initialTaskCompletions)
  const [badges, setBadges] = useState<Record<string, GuildMemberBadgeRecord>>(initialEarnedBadges)
  const [openTaskSlug, setOpenTaskSlug] = useState<string | null>(null)
  const [draftNote, setDraftNote] = useState('')
  const [draftUrl, setDraftUrl] = useState('')
  const [draftBosId, setDraftBosId] = useState('')
  const [draftSafetyAck, setDraftSafetyAck] = useState(false)
  const [savingSlug, setSavingSlug] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ slug?: string; kind: 'ok' | 'err' | 'info'; text: string } | null>(null)
  const [recentBadgeBanner, setRecentBadgeBanner] = useState<string | null>(null)

  const completedLessons = useMemo(() => new Set(initialCompletedLessonSlugs), [initialCompletedLessonSlugs])

  const activeRank: ProgressionRank = guild.ranks.find(r => r.rank_slug === selectedRank) ?? guild.ranks[0]
  const activeColor = TIER_COLORS[activeRank.rank_slug]
  const isSafetyGuild = guild.slug === 'guilds-herbalist-guild' || guild.slug === 'guilds-forager-guild'
  const isWitchlingGuild = guild.slug === 'guilds-witchling-guild'
  const isElderGuild = guild.slug === 'guilds-elder-guild'

  const apprenticeSafetyDone = useMemo(() => {
    const appRank = guild.ranks.find(r => r.rank_slug === 'apprentice')
    if (!appRank) return false
    const safetyTask = appRank.tasks.find(t => isSafetyTask(guild.slug, 'apprentice', t.slug))
    const safetyLesson = appRank.lessons.find(l => l.is_safety_check)
    const taskOk = safetyTask ? tasks[safetyTask.slug]?.status === 'completed' : true
    const lessonOk = safetyLesson?.existing_curriculum_lesson_slug
      ? completedLessons.has(safetyLesson.existing_curriculum_lesson_slug)
      : false
    return (safetyTask ? taskOk : lessonOk) || lessonOk
  }, [guild, tasks, completedLessons])

  function openTaskEditor(task: ProgressionTask) {
    if (openTaskSlug === task.slug) {
      setOpenTaskSlug(null)
      return
    }
    const existing = tasks[task.slug]
    setDraftNote(existing?.note ?? '')
    setDraftUrl(existing?.evidenceUrl ?? '')
    setDraftBosId(existing?.bosEntryId ?? '')
    setDraftSafetyAck(Boolean(existing?.safetyAcknowledged))
    setFeedback(null)
    setOpenTaskSlug(task.slug)
  }

  async function submitTask(task: ProgressionTask, action: 'complete' | 'uncomplete' = 'complete') {
    setSavingSlug(task.slug)
    setFeedback(null)
    try {
      const res = await fetch('/api/community/guilds/' + encodeURIComponent(guild.slug) + '/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId: task.slug,
          action,
          note: draftNote,
          evidenceUrl: draftUrl,
          bosEntryId: draftBosId || null,
          safetyAcknowledged: draftSafetyAck,
        }),
      })
      const data = await res.json()
      if (!data.ok) {
        setFeedback({
          slug: task.slug,
          kind: data.migrationPending ? 'info' : 'err',
          text: data.error || 'Could not update task.',
        })
        return
      }
      setTasks(prev => {
        const next = { ...prev }
        if (action === 'uncomplete' || !data.completion) delete next[task.slug]
        else next[task.slug] = data.completion
        return next
      })
      if (Array.isArray(data.newBadges) && data.newBadges.length > 0) {
        setBadges(prev => {
          const next = { ...prev }
          for (const b of data.newBadges as GuildMemberBadgeRecord[]) next[b.badgeId] = b
          return next
        })
        setRecentBadgeBanner(
          data.newBadges.length === 1
            ? 'New badge unlocked! Check your Badges & Milestones collection.'
            : data.newBadges.length + ' new badges unlocked! Check your Badges & Milestones collection.',
        )
      }
      setFeedback({
        slug: task.slug,
        kind: 'ok',
        text:
          action === 'uncomplete'
            ? 'Task cleared.'
            : data.completion?.status === 'pending_review'
              ? 'Submitted for peer or leader review.'
              : 'Task recorded.',
      })
      if (action === 'complete') setOpenTaskSlug(null)
    } catch {
      setFeedback({ slug: task.slug, kind: 'err', text: 'The connection was interrupted while saving your task. Please check your internet connection and try again.' })
    } finally {
      setSavingSlug(null)
    }
  }

  const totalTasks = guild.ranks.reduce((s, r) => s + r.tasks.length, 0)
  const doneTasks = guild.ranks.reduce(
    (s, r) => s + r.tasks.filter(t => tasks[t.slug]?.status === 'completed' || tasks[t.slug]?.status === 'pending_review').length,
    0,
  )
  const totalLessons = guild.ranks.reduce((s, r) => s + r.lessons.length, 0)
  const doneLessons = guild.ranks.reduce(
    (s, r) => s + r.lessons.filter(l => l.existing_curriculum_lesson_slug && completedLessons.has(l.existing_curriculum_lesson_slug)).length,
    0,
  )
  const earnedRankBadges = guild.ranks.filter(r => Boolean(badges[r.badge.slug])).length

  return (
    <section id="progression" style={{ marginTop: 28, scrollMarginTop: 120 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
        <h2 style={{ ...headingStyle, color: '#d4a496', fontSize: 26 }}>Guild Progression Ladder</h2>
        <a href="/community/guilds/badges" style={{ ...link, fontSize: 14, fontWeight: 600 }}>
          View All Badges &amp; Milestones →
        </a>
      </div>

      {/* Standing Guardrail: Open Access */}
      <Card style={{ borderColor: '#d4a49666', background: 'var(--raised)', padding: 14, marginBottom: 14 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ flex: '1 1 320px' }}>
            <strong style={{ color: '#d4a496' }}>Open Access — Never Locked:</strong>{' '}
            <span style={{ fontSize: 14 }}>
              Nothing in <em>The Purple Door Compendium</em> is ever locked behind guild ranks. Ranks mark your study, safety readiness, and mentorship across the 28-day one-full-cycle commitment.
            </span>
          </div>
          <div style={{ display: 'flex', gap: 14, fontSize: 13, color: '#e6d8de', flexWrap: 'wrap' }}>
            <span><strong style={{ color: '#d4a496' }}>{doneLessons}/{totalLessons}</strong> lessons</span>
            <span><strong style={{ color: '#d4a496' }}>{doneTasks}/{totalTasks}</strong> tasks</span>
            <span><strong style={{ color: '#d4a496' }}>{earnedRankBadges}/4</strong> badges</span>
          </div>
        </div>
      </Card>

      {/* Guild-Specific Safety / Governance Notices */}
      {isSafetyGuild ? (
        <Card style={{ borderColor: apprenticeSafetyDone ? '#6f9f78' : '#b85449', background: 'var(--surface)', padding: 14, marginBottom: 14 }}>
          <strong style={{ color: apprenticeSafetyDone ? '#9fd3a8' : '#f0998d', fontSize: 15 }}>
            {apprenticeSafetyDone
              ? '✓ Apprentice Toxic-Plant Safety Check Recorded'
              : '⚠ Required Toxic-Plant & Look-Alike Safety Check (70 Baneful Warnings)'}
          </strong>
          <p style={{ margin: '6px 0 0', fontSize: 14 }}>
            {guild.slug === 'guilds-forager-guild'
              ? 'Before any wild harvest or preparation task, Forager Apprentices must complete the toxic look-alike safety review grounded in all 70 warnings in The Purple Door Compendium.'
              : 'Before preparing infusions, salves, or apothecary blends, Herbalist Apprentices must complete the 70 baneful-plant safety check in The Purple Door Compendium.'}{' '}
            <a href="/community/foraging" style={{ ...link, fontWeight: 600 }}>Open Safety Warnings →</a>
          </p>
        </Card>
      ) : null}

      {isWitchlingGuild ? (
        <Card style={{ borderColor: '#cbbdd088', background: 'var(--surface)', padding: 14, marginBottom: 14 }}>
          <strong style={{ color: '#cbbdd0', fontSize: 15 }}>Parent &amp; Guardian Account Only</strong>
          <p style={{ margin: '6px 0 0', fontSize: 14 }}>
            Witchling Guild progress sits privately on the adult parent or guardian&apos;s own account. There are no self-serve minor accounts. The Witchling Guild is for ages 3–13. Age themes (Little Sprouts 3–6, Young Explorers 7–11, Older Children 12–13) live inside the four ranks below. Teens ages 14–17 have their own moderated youth group: <a href="/community/guilds/teen-seekers" style={{ ...link, fontWeight: 600 }}>Teen Seekers →</a>
          </p>
        </Card>
      ) : null}

      {isElderGuild ? (
        <Card style={{ borderColor: '#746b8e', background: 'var(--surface)', padding: 14, marginBottom: 14 }}>
          <strong style={{ color: '#cbbdd0', fontSize: 15 }}>Invitation-Only Elder Council Recognition</strong>
          <p style={{ margin: '6px 0 0', fontSize: 14 }}>
            The learning path below honors the four-rank guild ladder, but <strong>Elder Council recognition</strong> itself remains strictly by invitation from Gussy &amp; Grymm and is never granted automatically or self-claimed by completing lessons or badges.
          </p>
        </Card>
      ) : null}

      {migrationPending ? (
        <Card style={{ borderColor: '#d4a49655', background: 'var(--surface)', padding: 12, marginBottom: 14 }}>
          <span style={{ ...muted, color: '#f2e8eb', fontSize: 13.5, WebkitTextStroke: '0.25px currentColor' }}>
            You’re welcome to explore all of the lessons, tasks, and badges on this page. We’ll start saving your completed tasks and earned badges as soon as this feature is ready.
          </span>
        </Card>
      ) : null}

      {recentBadgeBanner ? (
        <Card style={{ borderColor: '#d4a496', background: 'var(--raised)', padding: 12, marginBottom: 14 }}>
          <strong style={{ color: '#d4a496' }}>✦ {recentBadgeBanner}</strong>{' '}
          <a href="/community/guilds/badges" style={link}>Open Badges →</a>
        </Card>
      ) : null}

      {/* 4-Rank Ladder Selector */}
      <div
        role="tablist"
        aria-label="Guild rank ladder"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
          gap: 10,
          marginBottom: 18,
        }}
      >
        {guild.ranks.map((r, idx) => {
          const color = TIER_COLORS[r.rank_slug]
          const isActive = r.rank_slug === activeRank.rank_slug
          const rTasksDone = r.tasks.filter(t => tasks[t.slug]?.status === 'completed' || tasks[t.slug]?.status === 'pending_review').length
          const rLessonsDone = r.lessons.filter(l => l.existing_curriculum_lesson_slug && completedLessons.has(l.existing_curriculum_lesson_slug)).length
          const hasBadge = Boolean(badges[r.badge.slug])
          return (
            <button
              key={r.rank_slug}
              role="tab"
              aria-selected={isActive}
              type="button"
              onClick={() => setSelectedRank(r.rank_slug)}
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                fontFamily: 'inherit',
                padding: '12px 14px',
                borderRadius: 'var(--radius)',
                background: isActive ? 'var(--raised)' : 'var(--surface)',
                border: isActive ? '2px solid ' + color : '1px solid var(--line)',
                color: '#fcf4f3',
                WebkitTextStroke: '0.28px currentColor',
                transition: 'border-color 120ms ease',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color }}>
                  Rank {idx + 1}
                </span>
                {hasBadge ? (
                  <span style={{ fontSize: 11, color: '#d4a496', fontWeight: 600 }}>★ Earned</span>
                ) : r.requires_leader_signoff ? (
                  <span style={{ fontSize: 11, color: '#e6d8de' }}>Sign-off</span>
                ) : null}
              </div>
              <div style={{ ...headingStyle, fontSize: 20, color: isActive ? color : '#fcf4f3', marginTop: 4 }}>
                {r.rank_title}
                {r.rank_slug === 'journeyman' ? <span style={{ fontSize: 12, color: '#e6d8de', display: 'block', fontFamily: 'inherit', letterSpacing: 0 }}>Guild Leader</span> : null}
              </div>
              <div style={{ fontSize: 12, color: '#e6d8de', marginTop: 6 }}>
                {rLessonsDone}/{r.lessons.length} lessons · {rTasksDone}/{r.tasks.length} tasks
              </div>
            </button>
          )
        })}
      </div>

      {/* Active Rank Panel */}
      <Card style={{ borderColor: activeColor + 'aa', padding: 20 }}>
        <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: 18 }}>
          {/* Rank Badge Emblem */}
          <div
            style={{
              flex: '0 0 112px',
              textAlign: 'center',
              padding: 10,
              borderRadius: 'var(--radius)',
              border: '1px solid ' + activeColor,
              background: 'rgba(20, 14, 24, 0.45)',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={badgeMotifs[activeRank.badge.motif_hint] ?? '/community/guild-badges/skeleton-key.webp'}
              alt={activeRank.badge.name + ' badge motif'}
              width={84}
              height={84}
              style={{ display: 'block', margin: '0 auto', width: 84, height: 84, objectFit: 'contain' }}
            />
            <div style={{ fontSize: 11, marginTop: 6, color: activeColor, fontWeight: 600 }}>
              {badges[activeRank.badge.slug] ? 'Badge Earned' : activeRank.requires_leader_signoff ? 'Sign-Off Badge' : 'Rank Badge'}
            </div>
          </div>

          <div style={{ flex: '1 1 280px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h3 style={{ ...headingStyle, fontSize: 24, color: activeColor }}>
                {activeRank.rank_title}
                {activeRank.rank_slug === 'journeyman' ? ' (Guild Leader)' : ''}
              </h3>
              <span
                style={{
                  fontSize: 12,
                  padding: '2px 10px',
                  borderRadius: 999,
                  border: '1px solid ' + activeColor,
                  color: activeColor,
                }}
              >
                {activeRank.requires_leader_signoff ? 'Confirmed by Leader / Elder Guild' : 'Self-paced'}
              </span>
            </div>
            <p style={{ margin: '8px 0 6px', fontSize: 15 }}>{activeRank.summary}</p>
            <p style={{ ...muted, margin: '0 0 8px', fontSize: 13 }}>{activeRank.role_note}</p>
            <div style={{ fontSize: 13, color: 'var(--fg)', background: 'var(--raised)', padding: '8px 12px', borderRadius: 8, border: '1px solid var(--line)' }}>
              <strong style={{ color: activeColor }}>Badge — {activeRank.badge.name}:</strong>{' '}
              {activeRank.badge.description}
              <div style={{ ...muted, fontSize: 12, marginTop: 3 }}>Earn rule: {activeRank.badge.earn_rule}</div>
            </div>
          </div>
        </div>

        {/* Lessons */}
        <h4 style={{ ...headingStyle, fontSize: 19, color: '#d4a496', marginTop: 18, marginBottom: 10 }}>
          Lessons ({activeRank.lessons.length})
        </h4>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 22 }}>
          {activeRank.lessons.map(lesson => {
            const linkedSlug = lesson.existing_curriculum_lesson_slug
            const isDone = Boolean(linkedSlug && completedLessons.has(linkedSlug))
            const currLessonId = linkedSlug ? curriculumLessonIdsBySlug[linkedSlug] : undefined
            const learnHref = currLessonId
              ? '/community/guilds/' + encodeURIComponent(guild.slug) + '/learn#' + encodeURIComponent(currLessonId)
              : '/community/guilds/' + encodeURIComponent(guild.slug) + '/learn'
            return (
              <div
                key={lesson.slug}
                style={{
                  padding: 14,
                  borderRadius: 'var(--radius)',
                  border: lesson.is_safety_check ? '1px solid #b85449' : '1px solid var(--line)',
                  background: lesson.is_safety_check ? 'rgba(184, 84, 73, 0.08)' : 'var(--bg)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <div style={{ flex: '1 1 260px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 15, color: lesson.is_safety_check ? '#f0998d' : 'var(--fg)' }}>
                        {isDone ? '✓ ' : ''}{lesson.title}
                      </strong>
                      {lesson.is_safety_check ? (
                        <span style={{ fontSize: 11, padding: '1px 8px', borderRadius: 999, background: '#8f5b52', color: '#fff' }}>
                          Required Safety Check
                        </span>
                      ) : null}
                      <span style={{ fontSize: 12, color: '#e6d8de' }}>~{lesson.estimated_minutes} min</span>
                    </div>
                    <p style={{ margin: '6px 0 8px', fontSize: 14 }}>{lesson.summary}</p>
                    {lesson.key_takeaways.length > 0 ? (
                      <ul style={{ margin: '0 0 8px 18px', padding: 0, fontSize: 13, color: '#e6d8de' }}>
                        {lesson.key_takeaways.map(kt => <li key={kt}>{kt}</li>)}
                      </ul>
                    ) : null}
                    {lesson.compendium_topics.length > 0 ? (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <span style={{ fontSize: 12, color: '#e6d8de' }}>Compendium topics:</span>
                        {lesson.compendium_topics.map(ct => (
                          <a
                            key={ct.entry_id}
                            href={topicHrefs[ct.entry_id] ?? '/community/codex'}
                            style={{
                              fontSize: 12,
                              padding: '2px 8px',
                              borderRadius: 999,
                              border: '1px solid var(--line)',
                              color: '#d4a496',
                              textDecoration: 'none',
                              background: 'var(--surface)',
                            }}
                          >
                            {ct.name}
                          </a>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  {linkedSlug ? (
                    <a
                      href={learnHref}
                      style={{
                        ...btn,
                        padding: '6px 12px',
                        fontSize: 13,
                        textDecoration: 'none',
                        background: isDone ? 'var(--surface)' : '#8f5b52',
                        color: isDone ? '#d4a496' : '#fff',
                        border: isDone ? '1px solid #d4a496' : 'none',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {isDone ? 'Review Lesson' : 'Open Lesson →'}
                    </a>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>

        {/* Hands-On Tasks */}
        <h4 style={{ ...headingStyle, fontSize: 19, color: '#d4a496', marginBottom: 10 }}>
          Required Hands-On Tasks ({activeRank.tasks.length})
        </h4>
        {!isJoined ? (
          <p style={{ ...muted, fontSize: 13, marginTop: -4, marginBottom: 10 }}>
            Join this guild below to track your 28-day cycle alongside these tasks.
          </p>
        ) : null}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {activeRank.tasks.map(task => {
            const comp = tasks[task.slug]
            const isOpen = openTaskSlug === task.slug
            const safetyRequired = isSafetyTask(guild.slug, activeRank.rank_slug, task.slug)
            const statusColor =
              comp?.status === 'completed'
                ? '#9fd3a8'
                : comp?.status === 'pending_review'
                  ? '#d4a496'
                  : 'var(--muted)'
            return (
              <div
                key={task.slug}
                style={{
                  padding: 14,
                  borderRadius: 'var(--radius)',
                  border: safetyRequired
                    ? '1px solid #b85449'
                    : comp?.status === 'completed'
                      ? '1px solid #6f9f78'
                      : '1px solid var(--line)',
                  background: 'var(--bg)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ flex: '1 1 260px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 15 }}>
                        {comp?.status === 'completed' ? '✓ ' : comp?.status === 'pending_review' ? '⧗ ' : '○ '}
                        {task.title}
                      </strong>
                      <span
                        style={{
                          fontSize: 11,
                          padding: '1px 8px',
                          borderRadius: 999,
                          border: '1px solid var(--line)',
                          color: '#e6d8de',
                        }}
                      >
                        {TYPE_LABELS[task.submission_type]}
                      </span>
                      {safetyRequired ? (
                        <span style={{ fontSize: 11, padding: '1px 8px', borderRadius: 999, background: '#8f5b52', color: '#fff' }}>
                          Safety Check Gate
                        </span>
                      ) : null}
                      {comp ? (
                        <span style={{ fontSize: 12, color: statusColor, fontWeight: 600 }}>
                          {comp.status === 'completed' ? 'Completed' : comp.status === 'pending_review' ? 'Pending Review' : 'Needs Changes'}
                        </span>
                      ) : null}
                    </div>
                    <p style={{ margin: '5px 0 0', fontSize: 14 }}>{task.description}</p>
                    {comp?.note ? (
                      <p style={{ ...muted, fontSize: 13, margin: '6px 0 0' }}>Saved note: {comp.note}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => openTaskEditor(task)}
                    style={{
                      ...btn,
                      padding: '6px 12px',
                      fontSize: 13,
                      background: comp ? 'var(--surface)' : '#8f5b52',
                      color: comp ? '#d4a496' : '#fff',
                      border: comp ? '1px solid #d4a496' : 'none',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {isOpen ? 'Close' : comp ? 'Update' : task.submission_type === 'peer_review' ? 'Submit for Review' : 'Record Task'}
                  </button>
                </div>

                {isOpen ? (
                  <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {safetyRequired ? (
                      <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, color: '#f0998d', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={draftSafetyAck}
                          onChange={e => setDraftSafetyAck(e.target.checked)}
                          style={{ marginTop: 3 }}
                        />
                        <span>
                          I have reviewed all 70 toxic-plant &amp; look-alike warnings in The Purple Door Compendium and understand never to ingest or apply an unidentified plant.
                        </span>
                      </label>
                    ) : null}

                    {task.submission_type === 'bos_entry' ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <label style={{ fontSize: 13, color: '#e6d8de' }}>
                          Link a Book of Shadows entry (optional) —{' '}
                          <a href="/community/book-of-shadows" style={link}>Open Book of Shadows</a>
                        </label>
                        <select
                          value={draftBosId}
                          onChange={e => setDraftBosId(e.target.value)}
                          style={input}
                        >
                          <option value="">— No linked entry yet —</option>
                          {bosEntries.map(be => (
                            <option key={be.id} value={be.id}>{be.title}</option>
                          ))}
                        </select>
                      </div>
                    ) : null}

                    {(task.submission_type === 'photo_or_note' || task.submission_type === 'guild_post' || task.submission_type === 'peer_review') ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <label style={{ fontSize: 13, color: '#e6d8de' }}>
                          {task.submission_type === 'guild_post'
                            ? 'Post link (optional — share in the Guild feed or Facebook group)'
                            : 'Photo or evidence link (optional, https:// or /...)'}
                        </label>
                        <input
                          type="text"
                          value={draftUrl}
                          onChange={e => setDraftUrl(e.target.value)}
                          placeholder="https://..."
                          style={input}
                        />
                      </div>
                    ) : null}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <label style={{ fontSize: 13, color: '#e6d8de' }}>
                        Reflection or completion note {task.submission_type === 'checkbox' ? '(optional)' : ''}
                      </label>
                      <textarea
                        rows={3}
                        value={draftNote}
                        onChange={e => setDraftNote(e.target.value)}
                        placeholder={
                          task.submission_type === 'peer_review'
                            ? 'Share a short summary for your Guild Leader or Elder Council reviewer...'
                            : 'Record what you practiced, observed, or made...'
                        }
                        style={{ ...input, resize: 'vertical' }}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                      <button
                        type="button"
                        disabled={savingSlug === task.slug || (safetyRequired && !draftSafetyAck)}
                        onClick={() => submitTask(task, 'complete')}
                        style={{
                          ...btn,
                          background: '#8f5b52',
                          color: '#fff',
                          opacity: savingSlug === task.slug || (safetyRequired && !draftSafetyAck) ? 0.6 : 1,
                        }}
                      >
                        {savingSlug === task.slug
                          ? 'Saving...'
                          : task.submission_type === 'peer_review'
                            ? 'Submit for Review'
                            : 'Mark Task Complete'}
                      </button>
                      {comp ? (
                        <button
                          type="button"
                          disabled={savingSlug === task.slug}
                          onClick={() => submitTask(task, 'uncomplete')}
                          style={{
                            ...btn,
                            background: 'var(--surface)',
                            color: '#e6d8de',
                            border: '1px solid var(--line)',
                          }}
                        >
                          Clear Completion
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {feedback && feedback.slug === task.slug ? (
                  <p
                    style={{
                      margin: '8px 0 0',
                      fontSize: 13,
                      color: feedback.kind === 'ok' ? '#9fd3a8' : feedback.kind === 'info' ? '#d4a496' : '#f0998d',
                    }}
                  >
                    {feedback.text}
                  </p>
                ) : null}
              </div>
            )
          })}
        </div>

        {/* Sign-off reminder for Journeyman / Master */}
        {activeRank.requires_leader_signoff ? (
          <p style={{ ...muted, fontSize: 13, margin: '14px 0 0' }}>
            {activeRank.rank_slug === 'master' && isElderGuild
              ? 'Elder Council recognition is granted exclusively by invitation from Gussy & Grymm — never self-claimed.'
              : 'Completing lessons and tasks prepares your portfolio. ' +
                (activeRank.rank_slug === 'journeyman'
                  ? 'Journeyman (Guild Leader) rank and badge are confirmed by an existing Guild Leader or the Elder Guild.'
                  : 'Master rank and badge are signed off by the Elder Guild or Gussy & Grymm.')}
          </p>
        ) : null}
      </Card>
    </section>
  )
}
