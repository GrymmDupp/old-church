'use client'

import { useState } from 'react'

export default function ShopFilters({
  q,
  category,
  artist,
  intention,
  sort,
  gather,
  trade,
  categories,
  makers,
  intentions,
}: {
  q: string
  category: string
  artist: string
  intention: string
  sort: string
  gather: string
  trade: string
  categories: string[]
  makers: { slug: string; label: string }[]
  intentions: { key: string; title: string }[]
}) {
  const [open, setOpen] = useState(false)
  const active = [category, artist, intention].filter(Boolean).length

  return (
    <form method="get" action="/beyond-the-veil" className="btv-find" role="search" aria-label="Search and filter the shelves">
      <div className="btv-find-line">
        <label className="btv-find-search">
          <span className="sr-only">Search the shelves</span>
          <input type="search" name="q" defaultValue={q} placeholder="Search the shelves" />
        </label>
        <button type="button" className="btv-btn btv-btn-secondary btv-find-toggle" aria-expanded={open} onClick={() => setOpen(v => !v)}>
          Filters{active ? ' (' + active + ')' : ''}
        </button>
        <button type="submit" className="btv-btn btv-find-go">Show</button>
      </div>

      <div className={'btv-find-panel' + (open ? ' is-open' : '')}>
        <div className="btv-find-panel-head">
          <strong>Find a piece</strong>
          <button type="button" className="btv-find-close" onClick={() => setOpen(false)}>Close</button>
        </div>
        <label>
          Category
          <select name="category" defaultValue={category}>
            <option value="">All categories</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label>
          Maker
          <select name="artist" defaultValue={artist}>
            <option value="">All makers</option>
            {makers.map(m => <option key={m.slug} value={m.slug}>{m.label}</option>)}
          </select>
        </label>
        <label>
          Intention
          <select name="intention" defaultValue={intention}>
            <option value="">All intentions</option>
            {intentions.map(i => <option key={i.key} value={i.key}>{i.title}</option>)}
          </select>
        </label>
        <label>
          Sort by
          <select name="sort" defaultValue={sort}>
            <option value="newest">Newest</option>
            <option value="maker">Maker A–Z</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="az">Name A to Z</option>
          </select>
        </label>
        {gather && <input type="hidden" name="gather" value={gather} />}
        {trade && <input type="hidden" name="trade" value={trade} />}
        <div className="btv-find-actions">
          <button type="submit" className="btv-btn">Show results</button>
          <a href="/beyond-the-veil#btv-catalog-title" className="btv-btn btv-btn-secondary">Clear</a>
        </div>
      </div>
    </form>
  )
}
