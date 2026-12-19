'use client'
import { useEffect, useMemo, useState } from 'react'
import { getSkySnapshot } from '@/lib/community/sky'

interface OfflineEntry {
  id: string
  name: string
  type: string
  category?: string | null
  summary: string
  body?: string | null
  toxic: boolean
  warning?: string | null
  deityNotice?: boolean
  culturalCareNotice?: string | null
  tags: string[]
  aliases?: string[]
}

interface OfflineSnapshot {
  generated_at: string
  count: number
  toxic_count: number
  entries: OfflineEntry[]
}

export default function OfflinePage() {
  const [snap, setSnap] = useState<OfflineSnapshot | null>(null)
  const [q, setQ] = useState('')
  const [onlyToxic, setOnlyToxic] = useState(false)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const sky = useMemo(() => getSkySnapshot(), [])

  useEffect(() => {
    fetch('/offline/codex-app-ready.json')
      .then(r => r.json())
      .then((d: OfflineSnapshot) => { setSnap(d); setStatus('ready') })
      .catch(() => setStatus('error'))
  }, [])

  const matches = useMemo(() => {
    if (!snap) return []
    const needle = q.trim().toLowerCase()
    return snap.entries
      .filter(e => {
        if (onlyToxic && !e.toxic) return false
        if (!needle) return true
        return (
          e.name.toLowerCase().includes(needle) ||
          e.type.toLowerCase().includes(needle) ||
          e.summary.toLowerCase().includes(needle) ||
          e.tags.some(t => t.toLowerCase().includes(needle))
          || (e.aliases ?? []).some(a => a.toLowerCase().includes(needle))
        )
      })
      .slice(0, 40)
  }, [snap, q, onlyToxic])

  return (
    <main style={{ maxWidth: 880, margin: '0 auto', padding: '24px 16px 64px', fontFamily: 'system-ui, sans-serif' }}>
      <div
        role="status"
        style={{
          background: '#2b1834',
          color: '#f5ead6',
          border: '1px solid #d4a64a',
          borderRadius: 10,
          padding: '12px 16px',
          marginBottom: 20,
        }}
      >
        <strong>Offline Mode</strong> — You can search the cached Compendium snapshot (including all foraging &amp; toxic-plant safety warnings) and check Today’s Sky without signal. Reconnect to sync changes or open member pages.
      </div>

      <h1 style={{ margin: '0 0 6px' }}>Offline Compendium &amp; Today’s Sky</h1>
      <p style={{ opacity: 0.8, marginTop: 0 }}>
        {sky.moon.glyph} {sky.moon.phase} ({sky.moon.illuminationPct}%) · Sun in {sky.sun.sign} · {sky.wheel.theme}
        {sky.nextSabbat ? ` · Next Sabbat: ${sky.nextSabbat.name} (${sky.nextSabbat.date})` : ''}
      </p>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16, alignItems: 'center' }}>
        <input
          type="search"
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Search 1,519 offline Compendium entries (plants, stones, deities, foraging)…"
          aria-label="Search offline Compendium"
          style={{ flex: '1 1 260px', padding: '10px 12px', borderRadius: 8, border: '1px solid #777', fontSize: 15 }}
        />
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14 }}>
          <input type="checkbox" checked={onlyToxic} onChange={e => setOnlyToxic(e.target.checked)} />
          Toxic / Baneful warnings only ({snap?.toxic_count ?? 70})
        </label>
      </div>

      {status === 'loading' ? <p>Loading cached Compendium snapshot…</p> : null}
      {status === 'error' ? <p>Offline Compendium snapshot has not been cached on this device yet. Open the app once while online to cache it.</p> : null}

      {snap ? (
        <p style={{ fontSize: 13, opacity: 0.75 }}>
          Showing {matches.length} of {snap.count.toLocaleString()} cached entries ({snap.toxic_count} toxic warnings included).
        </p>
      ) : null}

      <div style={{ display: 'grid', gap: 12 }}>
        {matches.map(e => (
          <article
            key={e.id}
            style={{
              border: e.toxic ? '2px solid #c94a4a' : '1px solid #666',
              borderRadius: 10,
              padding: '12px 14px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <strong>{e.name}</strong>
              <span style={{ fontSize: 12, opacity: 0.75 }}>{e.type}</span>
            </div>
            {e.toxic ? (
              <p role="alert" style={{ color: '#c94a4a', fontWeight: 700, margin: '6px 0' }}>
                ⚠ Toxic · do not ingest — {e.warning}
              </p>
            ) : null}
            {e.culturalCareNotice ? (
              <p style={{ color: '#c48a2c', fontSize: 13, margin: '6px 0' }}>
                Cultural care · learned, not taken: {e.culturalCareNotice}
              </p>
            ) : null}
            {e.summary ? <p style={{ margin: '6px 0 0', fontSize: 14 }}>{e.summary}</p> : null}
          </article>
        ))}
      </div>

      <p style={{ marginTop: 24 }}>
        <a href="/community">Try returning to Community Home →</a>
      </p>
    </main>
  )
}
