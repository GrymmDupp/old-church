'use client'
import { useMemo, useState } from 'react'
import IntentionMatchCard, { type PreviewMatch } from './IntentionMatchCard'

export interface ResolvedMatch {
  entry_id: string
  name: string
  href: string
  evidence?: string
  matched_field?: string
  toxic?: boolean
  cultural_care_notice?: string | null
  image?: string | null
  fallbackImage?: string | null
  swatch?: string | null
  summary?: string | null
  warning?: string | null
}

export interface ResolvedIntention {
  key: string
  label: string
  synonyms: string[]
  total: number
  counts_by_category: Record<string, number>
  matches: Record<string, ResolvedMatch[]>
}

export interface CategoryMeta {
  key: string
  label: string
}

export default function IntentionExplorer({
  intentions,
  categories,
  initialIntention,
}: {
  intentions: ResolvedIntention[]
  categories: CategoryMeta[]
  initialIntention?: string
}) {
  const [query, setQuery] = useState('')
  const [selectedKey, setSelectedKey] = useState<string>(
    intentions.some(i => i.key === initialIntention) ? (initialIntention as string) : (intentions[0]?.key ?? 'protection')
  )
  const [catFilter, setCatFilter] = useState<string>('all')
  const [preview, setPreview] = useState<{ id: string; pinned: boolean } | null>(null)

  const filteredIntentions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return intentions
    return intentions.filter(i =>
      i.label.toLowerCase().includes(q) ||
      i.key.toLowerCase().includes(q) ||
      i.synonyms.some(s => s.toLowerCase().includes(q))
    )
  }, [intentions, query])

  const active = useMemo(() => {
    return filteredIntentions.find(i => i.key === selectedKey) ?? filteredIntentions[0] ?? intentions[0]
  }, [filteredIntentions, selectedKey, intentions])

  const activeCats = useMemo(() => {
    if (!active) return []
    return categories.filter(c => (active.matches[c.key]?.length ?? 0) > 0)
  }, [active, categories])

  const visibleCats = catFilter === 'all' ? activeCats : activeCats.filter(c => c.key === catFilter)

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <label htmlFor="intention-search" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 6 }}>
          Filter intentions by keyword or synonym (e.g. wealth, mourning, shielding, calm):
        </label>
        <input
          id="intention-search"
          type="search"
          value={query}
          onChange={e => { setQuery(e.target.value); setCatFilter('all') }}
          placeholder="Search intentions or synonyms…"
          style={{
            width: '100%',
            padding: '10px 12px',
            background: 'var(--surface)',
            color: 'var(--ink)',
            border: '1px solid var(--line)',
            borderRadius: 'var(--radius)',
            font: 'inherit',
          }}
        />
      </div>

      <div role="tablist" aria-label="Intentions" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        {filteredIntentions.map(item => {
          const isSelected = active?.key === item.key
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => { setSelectedKey(item.key); setCatFilter('all') }}
              style={{
                padding: '7px 12px',
                borderRadius: 999,
                fontSize: 13,
                cursor: 'pointer',
                border: '1px solid ' + (isSelected ? 'var(--accent)' : 'var(--line)'),
                background: isSelected ? 'var(--accent)' : 'var(--surface)',
                color: isSelected ? 'var(--bg)' : 'var(--ink)',
                fontWeight: isSelected ? 600 : 400,
              }}
            >
              {item.label} <span style={{ opacity: 0.75 }}>({item.total})</span>
            </button>
          )
        })}
        {filteredIntentions.length === 0 ? (
          <p style={{ color: 'var(--muted)' }}>No intention matches “{query}”. Try a broader word like protection, healing, or peace.</p>
        ) : null}
      </div>

      {active ? (
        <section aria-live="polite">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 500, margin: 0 }}>
              {active.label}
            </h2>
            <span style={{ color: 'var(--muted)', fontSize: 14 }}>{active.total} verified Compendium links</span>
          </div>

          {active.synonyms.length ? (
            <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 0 }}>
              Also matched: {active.synonyms.join(', ')}
            </p>
          ) : null}

          {active.key === 'solstice' ? (
            <div style={{ background: 'var(--raised)', border: '1px solid var(--accent)', borderRadius: 'var(--radius)', padding: 14, marginBottom: 16 }}>
              <strong>Explore the season:</strong> Solstice correspondences span both <a href="/community/codex/wheel/wheel-yule" style={{ color: 'var(--accent)' }}>Yule (Winter Solstice)</a> and{' '}
              <a href="/community/codex/wheel/wheel-litha-midsummer" style={{ color: 'var(--accent)' }}>Litha (Summer Solstice)</a>. Open either festival page for its full seasonal plants, stones, and traditions.
            </div>
          ) : null}

          {activeCats.length > 1 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 }} aria-label="Filter by category">
              <button
                type="button"
                onClick={() => setCatFilter('all')}
                style={{
                  padding: '4px 10px',
                  borderRadius: 'var(--radius)',
                  fontSize: 12,
                  cursor: 'pointer',
                  border: '1px solid ' + (catFilter === 'all' ? 'var(--accent)' : 'var(--line)'),
                  background: catFilter === 'all' ? 'var(--raised)' : 'var(--surface)',
                  color: catFilter === 'all' ? 'var(--accent)' : 'var(--muted)',
                }}
              >
                All categories ({activeCats.length})
              </button>
              {activeCats.map(cat => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCatFilter(cat.key)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 'var(--radius)',
                    fontSize: 12,
                    cursor: 'pointer',
                    border: '1px solid ' + (catFilter === cat.key ? 'var(--accent)' : 'var(--line)'),
                    background: catFilter === cat.key ? 'var(--raised)' : 'var(--surface)',
                    color: catFilter === cat.key ? 'var(--accent)' : 'var(--muted)',
                  }}
                >
                  {cat.label} ({active.matches[cat.key]?.length ?? 0})
                </button>
              ))}
            </div>
          ) : null}

          {visibleCats.map(cat => {
            const list = active.matches[cat.key] ?? []
            return (
              <div key={cat.key} style={{ marginBottom: 22 }}>
                <h3 style={{ fontSize: 17, margin: '0 0 10px', color: 'var(--accent)' }}>
                  {cat.label} <span style={{ color: 'var(--muted)', fontWeight: 400, fontSize: 14 }}>({list.length})</span>
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 10 }}>
                  {list.map(m => {
                    const cardId = cat.key + '-' + m.entry_id
                    const pm: PreviewMatch = {
                      ...m,
                      categoryKey: cat.key,
                      categoryLabel: cat.label,
                      image: m.image ?? null,
                      fallbackImage: m.fallbackImage ?? null,
                      swatch: m.swatch ?? null,
                      summary: m.summary ?? null,
                      warning: m.warning ?? null,
                    }
                    return (
                      <IntentionMatchCard
                        key={cardId}
                        match={pm}
                        intentionKey={active.key}
                        intentionLabel={active.label}
                        open={preview?.id === cardId}
                        pinned={preview?.id === cardId && preview.pinned}
                        onOpen={pinned => setPreview(prev => (prev?.id === cardId && prev.pinned && !pinned ? prev : { id: cardId, pinned }))}
                        onClose={() => setPreview(prev => (prev?.id === cardId ? null : prev))}
                        onTogglePin={() =>
                          setPreview(prev => (prev?.id === cardId && prev.pinned ? null : { id: cardId, pinned: true }))
                        }
                      />
                    )
                  })}
                </div>
              </div>
            )
          })}
        </section>
      ) : null}
    </div>
  )
}
