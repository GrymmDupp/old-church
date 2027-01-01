'use client'
import { useEffect, useState } from 'react'

const KEY = 'pd_start_here_done_v1'

export default function StartHereProgress({ sectionIds }: { sectionIds: string[] }) {
  const [done, setDone] = useState<string[]>([])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) setDone(parsed.filter(x => typeof x === 'string'))
      }
    } catch { /* ignore */ }
  }, [])

  function toggle(id: string) {
    setDone(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
      try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* ignore */ }
      return next
    })
  }

  const count = sectionIds.filter(id => done.includes(id)).length

  return (
    <div
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--line)',
        borderRadius: 'var(--radius)',
        padding: '12px 16px',
        marginBottom: 18,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <strong style={{ fontSize: 14 }}>Your Start Here progress: {count} of {sectionIds.length} read</strong>
        {count === sectionIds.length ? (
          <span style={{ color: 'var(--accent)', fontSize: 13, fontWeight: 600 }}>Path complete — welcome in!</span>
        ) : (
          <span style={{ color: 'var(--muted)', fontSize: 13 }}>Saved only on this device</span>
        )}
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
        {sectionIds.map((id, i) => {
          const checked = done.includes(id)
          return (
            <button
              key={id}
              type="button"
              onClick={() => toggle(id)}
              aria-pressed={checked}
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 12,
                cursor: 'pointer',
                border: '1px solid ' + (checked ? 'var(--accent)' : 'var(--line)'),
                background: checked ? 'var(--accent)' : 'var(--raised)',
                color: checked ? 'var(--bg)' : 'var(--ink)',
                fontWeight: checked ? 600 : 400,
              }}
            >
              {checked ? '✓ ' : ''}{i + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}
