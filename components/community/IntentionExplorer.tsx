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
  verified?: boolean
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

const TILES: { title: string; key: string; image: string; meaning: string }[] = [
  { title: 'Protection', key: 'protection', image: '/canva/compendium/gussy_tarot/073-protective.webp', meaning: 'Protection is for feeling safe, shielded, and looked after.' },
  { title: 'Love', key: 'love', image: '/canva/compendium/gussy_tarot/004-affectionate.webp', meaning: 'Love is for romance, friendship, family, and kindness toward yourself.' },
  { title: 'Healing', key: 'healing', image: '/canva/compendium/category_pics/healing.webp', meaning: 'Healing is for recovery, rest, and feeling whole again.' },
  { title: 'Prosperity', key: 'prosperity-abundance', image: '/canva/compendium/gussy_tarot/034-generous.webp', meaning: 'Prosperity is for money, work, and the abundance you hope to welcome.' },
  { title: 'Peace & Calm', key: 'peace-calm', image: '/canva/compendium/gussy_tarot/010-calm.webp', meaning: 'Peace and calm are for quieting a busy mind and settling your heart.' },
  { title: 'Clarity', key: 'wisdom', image: '/canva/compendium/gussy_tarot/096-wise.webp', meaning: 'Clarity is for seeing a situation more clearly and learning what you need to know.' },
  { title: 'Courage', key: 'courage', image: '/canva/compendium/gussy_tarot/016-courageous.webp', meaning: 'Courage is for bravery, confidence, and taking the next step.' },
  { title: 'Cleansing', key: 'purification-cleansing', image: '/canva/compendium/category_pics/saining.webp', meaning: 'Cleansing is for clearing a space, a habit, or a heavy feeling.' },
  { title: 'Luck', key: 'luck', image: '/canva/compendium/plants_a_c/137-clover.webp', meaning: 'Luck is for good fortune and a little help from chance.' },
  { title: 'Sleep & Dreams', key: 'sleep-dreams', image: '/canva/compendium/gussy_tarot/064-pensive.webp', meaning: 'Sleep and dreams are for rest at night and the dreams that come with it.' },
  { title: 'Grief & Comfort', key: 'grief-loss-remembrance', image: '/canva/compendium/gussy_tarot/026-empathetic.webp', meaning: 'Grief and comfort are for loss, remembrance, and being gentle with yourself.' },
  { title: 'New Beginnings', key: 'new-beginnings', image: '/canva/compendium/gussy_tarot/003-adventurous.webp', meaning: 'New beginnings are for a fresh start and the first steps of something new.' },
]

const TILE_KEYS = new Set(TILES.map(t => t.key))

const PLANET_IMAGE: Record<string, string> = {
  Sun: '/planner-2027/planet-sun-ivory.png',
  Moon: '/planner-2027/planet-moon-ivory.png',
  Mars: '/planner-2027/planet-mars-ivory.png',
  Mercury: '/planner-2027/planet-mercury-ivory.png',
  Jupiter: '/planner-2027/planet-jupiter-ivory.png',
  Venus: '/planner-2027/planet-venus-ivory.png',
  Saturn: '/planner-2027/planet-saturn-ivory.png',
}

const WEEKDAY = /^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday) \(([^)]+)\)$/

function displayTitle(intention: ResolvedIntention) {
  return TILES.find(t => t.key === intention.key)?.title ?? intention.label
}

function meaningFor(intention: ResolvedIntention) {
  const tile = TILES.find(t => t.key === intention.key)
  if (tile) return tile.meaning
  return intention.label + ' gathers the herbs, stones, and practices in the Compendium that speak to this intention.'
}

function isVerified(m: ResolvedMatch) {
  return Boolean(m.verified) || (m.href && !m.href.startsWith('/community/search?'))
}

function ranked(list: ResolvedMatch[]) {
  return list
    .map((m, index) => ({ m, index }))
    .sort((a, b) => Number(isVerified(b.m)) - Number(isVerified(a.m)) || a.index - b.index)
    .map(x => x.m)
}

function startHere(intention: ResolvedIntention, categories: CategoryMeta[]) {
  const slots = [
    { cat: 'plants', n: 2 },
    { cat: 'crystals', n: 2 },
    { cat: 'colors', n: 1 },
    { cat: 'deities', n: 1 },
  ]
  const picked: { cat: string; label: string; match: ResolvedMatch }[] = []
  const used = new Set<string>()
  const labelOf = (key: string) => categories.find(c => c.key === key)?.label ?? key

  for (const slot of slots) {
    const list = ranked(intention.matches[slot.cat] ?? [])
    let taken = 0
    for (const m of list) {
      if (taken >= slot.n) break
      if (used.has(m.entry_id)) continue
      used.add(m.entry_id)
      picked.push({ cat: slot.cat, label: labelOf(slot.cat), match: m })
      taken++
    }
  }

  if (picked.length < 6) {
    const leftovers: { cat: string; match: ResolvedMatch }[] = []
    for (const cat of categories) {
      for (const m of ranked(intention.matches[cat.key] ?? [])) {
        if (!used.has(m.entry_id)) leftovers.push({ cat: cat.key, match: m })
      }
    }
    leftovers.sort((a, b) => Number(isVerified(b.match)) - Number(isVerified(a.match)))
    const seenCats = new Set(picked.map(p => p.cat))
    const diverse = leftovers.filter(x => !seenCats.has(x.cat))
    const rest = leftovers.filter(x => seenCats.has(x.cat))
    for (const item of [...diverse, ...rest]) {
      if (picked.length >= 6) break
      if (used.has(item.match.entry_id)) continue
      used.add(item.match.entry_id)
      picked.push({ cat: item.cat, label: labelOf(item.cat), match: item.match })
    }
  }
  return picked.slice(0, 6)
}

function timingFor(intention: ResolvedIntention) {
  const days: { label: string; planet: string }[] = []
  for (const m of intention.matches.astrology ?? []) {
    const hit = m.name.match(WEEKDAY)
    if (hit) days.push({ label: hit[1] + ' (' + hit[2] + ')', planet: hit[2] })
  }
  let moon: string | null = null
  let moonImage: string | null = null
  for (const arr of Object.values(intention.matches)) {
    for (const m of arr) {
      const blob = (m.name + ' ' + (m.evidence ?? '')).toLowerCase()
      if (!moon && blob.includes('waning')) {
        moon = 'waning moon'
        moonImage = '/planner-2027/moon-waning-crescent.png'
      }
      if (!moon && blob.includes('waxing')) {
        moon = 'waxing moon'
        moonImage = '/planner-2027/moon-waxing-crescent.png'
      }
    }
  }
  if (!days.length && !moon) return null
  const parts = [...days.map(d => d.label)]
  if (moon) parts.push(moon)
  return { text: 'Good timing: ' + parts.join(', '), days, moonImage }
}

function toPreview(m: ResolvedMatch, cat: string, label: string): PreviewMatch {
  return {
    ...m,
    categoryKey: cat,
    categoryLabel: label,
    image: m.image ?? null,
    fallbackImage: m.fallbackImage ?? null,
    swatch: m.swatch ?? null,
    summary: m.summary ?? null,
    warning: m.warning ?? null,
  }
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
  const initial = intentions.some(i => i.key === initialIntention) ? initialIntention! : null
  const [selectedKey, setSelectedKey] = useState<string | null>(initial)
  const [query, setQuery] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [everything, setEverything] = useState(false)
  const [shown, setShown] = useState<Record<string, number>>({})
  const [preview, setPreview] = useState<{ id: string; pinned: boolean } | null>(null)
  const [bos, setBos] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [bosMsg, setBosMsg] = useState('')

  const active = intentions.find(i => i.key === selectedKey) ?? null

  const searched = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return intentions.filter(i =>
      i.label.toLowerCase().includes(q) ||
      i.key.toLowerCase().includes(q) ||
      displayTitle(i).toLowerCase().includes(q) ||
      i.synonyms.some(s => s.toLowerCase().includes(q))
    )
  }, [intentions, query])

  const rest = useMemo(() => {
    return intentions
      .filter(i => !TILE_KEYS.has(i.key))
      .slice()
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [intentions])

  function choose(key: string) {
    setSelectedKey(key)
    setEverything(false)
    setShown({})
    setPreview(null)
    setBos('idle')
    setBosMsg('')
    const url = new URL(window.location.href)
    url.searchParams.set('intention', key)
    window.history.pushState({}, '', url.pathname + url.search)
  }

  function backToStart() {
    setSelectedKey(null)
    setQuery('')
    setBos('idle')
    setBosMsg('')
    const url = new URL(window.location.href)
    url.searchParams.delete('intention')
    window.history.pushState({}, '', url.pathname + (url.searchParams.toString() ? '?' + url.searchParams.toString() : ''))
  }

  async function saveIntention() {
    if (!active || bos === 'saving') return
    setBos('saving')
    setBosMsg('')
    const title = displayTitle(active)
    try {
      const res = await fetch('/api/community/bos/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title,
          body: title + '\n\n' + meaningFor(active) + '\n\nMy notes:',
          entryType: 'note',
          tagsRaw: ['intention', title, active.label].join(', '),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.ok) {
        setBos('saved')
        setBosMsg('Saved to your Book of Shadows.')
      } else {
        setBos('error')
        setBosMsg(data.message || 'Could not save right now.')
      }
    } catch {
      setBos('error')
      setBosMsg('We couldn’t save this right now. Please try again.')
    }
  }

  if (!active) {
    const q = query.trim()
    return (
      <div className="intentions-home">
        <h1>What are you working on today?</h1>
        <p className="intentions-lead">Choose an intention, and we will gather the herbs, stones, colors, and stories that belong with it.</p>
        <div className="intentions-tiles">
          {TILES.map(tile => (
            <a
              key={tile.title}
              className="intentions-tile"
              href={'/community/intentions?intention=' + encodeURIComponent(tile.key)}
              onClick={e => {
                e.preventDefault()
                choose(tile.key)
              }}
            >
              <img src={tile.image} alt="" />
              <span>{tile.title}</span>
            </a>
          ))}
        </div>

        <label className="intentions-search">
          <span className="sr-only">Search intentions</span>
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Or type what you need… e.g., calm, money, protection"
          />
        </label>

        {q ? (
          <div className="intentions-results">
            {searched.length ? (
              <ul>
                {searched.map(i => (
                  <li key={i.key}>
                    <a
                      href={'/community/intentions?intention=' + encodeURIComponent(i.key)}
                      onClick={e => { e.preventDefault(); choose(i.key) }}
                    >
                      {displayTitle(i)}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p>We could not find that intention. Try a simpler word, such as calm or love.</p>
            )}
          </div>
        ) : (
          <div className="intentions-all">
            <button type="button" className="intentions-textbtn" onClick={() => setShowAll(v => !v)} aria-expanded={showAll}>
              {showAll ? 'Hide the full list' : 'See all intentions'}
            </button>
            {showAll ? (
              <ul>
                {rest.map(i => (
                  <li key={i.key}>
                    <a
                      href={'/community/intentions?intention=' + encodeURIComponent(i.key)}
                      onClick={e => { e.preventDefault(); choose(i.key) }}
                    >
                      {i.label}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
      </div>
    )
  }

  const title = displayTitle(active)
  const picks = startHere(active, categories)
  const timing = timingFor(active)

  return (
    <div className="intentions-detail">
      <button type="button" className="intentions-textbtn" onClick={backToStart}>Back to all intentions</button>
      <header className="intentions-hero">
        <h1>{title}</h1>
        <p>{meaningFor(active)}</p>
        {timing ? (
          <p className="intentions-timing">
            {timing.days.map(d => PLANET_IMAGE[d.planet] ? (
              <img key={d.label} src={PLANET_IMAGE[d.planet]} alt="" />
            ) : null)}
            {timing.moonImage ? <img src={timing.moonImage} alt="" /> : null}
            <span>{timing.text}</span>
          </p>
        ) : null}
      </header>

      <div className="intentions-actions">
        <a className="intentions-btn" href={'/community/sanctuary/working-table?intention=' + encodeURIComponent(active.key)}>
          Start a working with this
        </a>
        <button type="button" className="intentions-btn intentions-btn-quiet" onClick={saveIntention} disabled={bos === 'saving' || bos === 'saved'}>
          {bos === 'saved' ? 'Saved to my Book of Shadows' : bos === 'saving' ? 'Saving…' : 'Save to my Book of Shadows'}
        </button>
      </div>
      {bosMsg ? (
        <p role="status" className="intentions-status">
          {bosMsg}{' '}
          {bos === 'saved' ? <a href="/community/book-of-shadows">Open Book of Shadows</a> : null}
        </p>
      ) : null}

      <section aria-labelledby="start-here-title">
        <h2 id="start-here-title">Start here</h2>
        <p className="intentions-lead">A few good places to begin with {title.toLowerCase()}.</p>
        <div className="intentions-start">
          {picks.map(p => {
            const cardId = 'start-' + p.cat + '-' + p.match.entry_id
            return (
              <IntentionMatchCard
                key={cardId}
                match={toPreview(p.match, p.cat, p.label)}
                intentionKey={active.key}
                intentionLabel={title}
                open={preview?.id === cardId}
                pinned={preview?.id === cardId && preview.pinned}
                onOpen={pinned => setPreview(prev => (prev?.id === cardId && prev.pinned && !pinned ? prev : { id: cardId, pinned }))}
                onClose={() => setPreview(prev => (prev?.id === cardId ? null : prev))}
                onTogglePin={() => setPreview(prev => (prev?.id === cardId && prev.pinned ? null : { id: cardId, pinned: true }))}
              />
            )
          })}
        </div>
      </section>

      <section className="intentions-everything">
        <button type="button" className="intentions-btn intentions-btn-quiet" onClick={() => setEverything(v => !v)} aria-expanded={everything}>
          {everything ? 'Hide the full list for ' + title : 'See everything for ' + title}
        </button>
        {everything ? (
          <div className="intentions-cats">
            {categories.map(cat => {
              const list = active.matches[cat.key] ?? []
              if (!list.length) return null
              const limit = shown[cat.key] ?? 6
              const visible = list.slice(0, limit)
              return (
                <details key={cat.key} className="intentions-cat">
                  <summary>{cat.label}</summary>
                  <div className="intentions-start">
                    {visible.map(m => {
                      const cardId = cat.key + '-' + m.entry_id
                      return (
                        <IntentionMatchCard
                          key={cardId}
                          match={toPreview(m, cat.key, cat.label)}
                          intentionKey={active.key}
                          intentionLabel={title}
                          open={preview?.id === cardId}
                          pinned={preview?.id === cardId && preview.pinned}
                          onOpen={pinned => setPreview(prev => (prev?.id === cardId && prev.pinned && !pinned ? prev : { id: cardId, pinned }))}
                          onClose={() => setPreview(prev => (prev?.id === cardId ? null : prev))}
                          onTogglePin={() => setPreview(prev => (prev?.id === cardId && prev.pinned ? null : { id: cardId, pinned: true }))}
                        />
                      )
                    })}
                  </div>
                  {list.length > limit ? (
                    <button type="button" className="intentions-textbtn" onClick={() => setShown(s => ({ ...s, [cat.key]: limit + 6 }))}>
                      Show more
                    </button>
                  ) : null}
                </details>
              )
            })}
          </div>
        ) : null}
      </section>
    </div>
  )
}
