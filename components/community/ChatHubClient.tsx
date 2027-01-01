'use client'

import { useEffect, useState } from 'react'

export type ChatHubRow = {
  key: string
  href: string
  title: string
  subtitle?: string
  snippet: string
  timeLabel?: string
  otherActivityAt?: string | null
  notificationAt?: string | null
  serverUnread?: boolean
}

function storageKey(userId: string, room: string) {
  return 'pd_chat_seen_v1:' + userId + ':' + room
}

export function markChatSeen(userId: string, room: string, at = Date.now()) {
  try {
    const key = storageKey(userId, room)
    const previous = Number(localStorage.getItem(key) || 0)
    localStorage.setItem(key, String(Math.max(previous || 0, at)))
  } catch {
    // Storage may be unavailable; the chat still opens normally.
  }
}

export function ChatSeen({ userId, room }: { userId: string; room: string }) {
  useEffect(() => {
    const mark = () => {
      if (!document.hidden) markChatSeen(userId, room)
    }
    mark()
    window.addEventListener('pagehide', mark)
    document.addEventListener('visibilitychange', mark)
    return () => {
      window.removeEventListener('pagehide', mark)
      document.removeEventListener('visibilitychange', mark)
    }
  }, [userId, room])
  return null
}

export function ChatHubList({ rows, userId }: { rows: ChatHubRow[]; userId: string }) {
  const [seen, setSeen] = useState<Record<string, number> | null>(null)

  useEffect(() => {
    const load = () => {
      const next: Record<string, number> = {}
      for (const row of rows) {
        try {
          next[row.key] = Number(localStorage.getItem(storageKey(userId, row.key)) || 0)
        } catch {
          next[row.key] = 0
        }
      }
      setSeen(next)
    }
    load()
    window.addEventListener('pageshow', load)
    window.addEventListener('storage', load)
    return () => {
      window.removeEventListener('pageshow', load)
      window.removeEventListener('storage', load)
    }
  }, [rows, userId])

  return (
    <div className="chat-hub-list">
      {rows.map(row => {
        let unread = false
        if (row.serverUnread !== undefined) {
          unread = row.serverUnread
        } else if (seen) {
          const times = [row.otherActivityAt, row.notificationAt]
            .filter((t): t is string => Boolean(t))
            .map(t => Date.parse(t))
          unread = times.some(t => t > (seen[row.key] || 0))
        }
        return (
          <a
            key={row.key}
            href={row.href}
            className="chat-hub-row"
            onClick={() => {
              const latest = Math.max(
                Date.now(),
                row.otherActivityAt ? Date.parse(row.otherActivityAt) : 0,
                row.notificationAt ? Date.parse(row.notificationAt) : 0,
              )
              if (row.serverUnread === undefined) markChatSeen(userId, row.key, latest)
            }}
          >
            <span className="chat-hub-content">
              <span className="chat-hub-title">{row.title}</span>
              {row.subtitle && <span className="chat-hub-subtitle">{row.subtitle}</span>}
              <span className="chat-hub-snippet">{row.snippet}</span>
              {row.timeLabel && <span className="chat-hub-time">{row.timeLabel}</span>}
            </span>
            <span className="chat-hub-status">
              {unread && <span className="chat-hub-unread"><span aria-hidden="true" className="chat-hub-dot" />Unread</span>}
              <span aria-hidden="true" className="chat-hub-arrow">&rsaquo;</span>
            </span>
          </a>
        )
      })}
    </div>
  )
}
