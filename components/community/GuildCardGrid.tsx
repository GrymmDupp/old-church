'use client'
import { useEffect, useState } from 'react'

export type GuildCardData = {
  id: string
  name: string
  description: string
  weeklyWheel: string | null
  icon: string | null
  joined: boolean
  rankLabel: string | null
  href?: string
  isYouthGroup?: boolean
  canJoin?: boolean
  joinNote?: string
}

type Props = {
  guilds: GuildCardData[]
  joinAction: (form: FormData) => Promise<void>
  leaveAction: (form: FormData) => Promise<void>
}

export default function GuildCardGrid({ guilds, joinAction, leaveAction }: Props) {
  const [openId, setOpenId] = useState<string | null>(null)
  const open = guilds.find(g => g.id === openId) ?? null

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenId(null) }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  return (
    <>
      <div className="guild-card-grid">
        {guilds.map(g => (
          <button
            key={g.id}
            type="button"
            className={'guild-card' + (g.joined ? ' is-joined' : '')}
            onClick={() => setOpenId(g.id)}
            aria-haspopup="dialog"
          >
            {g.icon ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={g.icon} alt="" loading="lazy" className="guild-card-icon" />
            ) : <span className="guild-card-icon guild-card-icon-empty" aria-hidden="true" />}
            <span className="guild-card-name">{g.name}</span>
            <span className={'guild-card-status' + (g.joined ? ' is-joined' : '')}>{g.joined ? 'Joined · ' + (g.rankLabel ?? 'Seeker') : 'Tap to view'}</span>
          </button>
        ))}
      </div>

      {open ? (
        <div className="guild-modal-backdrop" onClick={() => setOpenId(null)}>
          <div
            className="guild-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="guild-modal-title"
            onClick={e => e.stopPropagation()}
          >
            <button type="button" className="guild-modal-close" onClick={() => setOpenId(null)} aria-label="Close guild details">Close</button>
            <div className="guild-modal-head">
              {open.icon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={open.icon} alt="" className="guild-modal-icon" />
              ) : null}
              <div>
                <h2 id="guild-modal-title" className="guild-modal-title">{open.isYouthGroup ? open.name : open.name + ' Guild'}</h2>
                <p className="guild-modal-status">{open.joined ? 'You are a member · ' + (open.rankLabel ?? 'Seeker') : 'You have not joined this guild yet'}</p>
              </div>
            </div>
            {open.description ? <p className="guild-modal-desc">{open.description}</p> : null}
            {open.weeklyWheel ? <p className="guild-modal-wheel"><strong>Weekly Wheel:</strong> {open.weeklyWheel}</p> : null}

            <div className="guild-modal-actions">
              {open.joined ? (
                <>
                  <p className="guild-modal-joined">Joined ✓ You are in the {open.name} Guild as {open.rankLabel ?? 'Seeker'}.</p>
                  <form action={leaveAction}>
                    <input type="hidden" name="guildId" value={open.id} />
                    <button type="submit" className="guild-modal-btn is-secondary">Leave this guild</button>
                  </form>
                </>
              ) : open.canJoin === false ? (
                open.joinNote ? <p className="guild-modal-status">{open.joinNote}</p> : null
              ) : (
                <form action={joinAction}>
                  <input type="hidden" name="guildId" value={open.id} />
                  <input type="hidden" name="returnTo" value="/community/guilds" />
                  <button type="submit" className="guild-modal-btn">
                    {open.isYouthGroup ? 'Join ' + open.name : 'Join ' + open.name + ' Guild as a Seeker'}
                  </button>
                </form>
              )}
              <a href={open.href ?? '/community/guilds/' + open.id} className="guild-modal-link">
                {open.isYouthGroup ? 'Open ' + open.name + ' →' : 'Open the ' + open.name + ' Guild page →'}
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
