'use client'

import { useEffect, useRef, useState } from 'react'
import { normalizeGloss, glossSlug, type GlossEntry } from '@/lib/community/glossarium-shared'
import { glossCategoryArt } from '@/lib/community/glossarium-art'
import styles from './Glossarium.module.css'

function shortDefinition(text: string): string {
  const clean = text.trim()
  const end = clean.search(/[.!?][ ]+/)
  const first = end >= 0 ? clean.slice(0, end + 1) : clean
  if (first.length <= 150) return first
  return first.slice(0, 147).replace(/ +[^ ]*$/, '') + '…'
}

function Row({ entry }: { entry: GlossEntry }) {
  const content = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={entry.image} alt={entry.alt} width={52} height={52} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
      <span className={styles.text}>
        <span className={styles.term}>{entry.term}</span>
        <span className={styles.definition}>{shortDefinition(entry.definition)}</span>
      </span>
    </>
  )
  return entry.href
    ? <a className={styles.row} href={entry.href}>{content}</a>
    : <div className={styles.row}>{content}</div>
}

export default function Glossarium() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [entries, setEntries] = useState<GlossEntry[]>([])
  const [popup, setPopup] = useState<{ term: string; entry?: GlossEntry; x: number; y: number } | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const res = await fetch('/api/community/glossarium', { cache: 'no-store' })
        if (res.ok) {
          const data = await res.json()
          if (active && Array.isArray(data)) setEntries(data)
          return
        }
      } catch { /* Try the saved glossary below. */ }
      try {
        const res = await fetch('/glossarium.json')
        const data = await res.json()
        if (active && Array.isArray(data)) {
          const art = glossCategoryArt('terms')
          setEntries(data.map((e: { term: string; definition: string }) => ({
            term: e.term,
            definition: e.definition,
            slug: glossSlug(e.term),
            href: '',
            image: art.src,
            alt: e.term + ' — category artwork for ' + art.label,
            imageKind: 'category',
            linked: false,
            category: 'terms',
          })))
        }
      } catch { /* Keep the panel available. */ }
    }
    void load()
    return () => { active = false }
  }, [open])

  useEffect(() => {
    const onUp = (event: Event) => {
      const target = event.target as Node | null
      if (target && (panelRef.current?.contains(target) || popupRef.current?.contains(target))) return
      const sel = window.getSelection()
      const text = sel?.toString().trim() ?? ''
      if (!text || text.length > 60 || text.split(/\s+/).length > 4) {
        setPopup(null)
        return
      }
      const hit = entries.find(e => normalizeGloss(e.term) === normalizeGloss(text))
      const range = sel && sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null
      setPopup({
        term: text,
        entry: hit,
        x: range ? Math.min(window.innerWidth - 280, Math.max(8, range.left)) : 16,
        y: range ? Math.min(window.innerHeight - 220, Math.max(8, range.bottom + 8)) : 80,
      })
    }
    document.addEventListener('mouseup', onUp)
    document.addEventListener('touchend', onUp)
    return () => {
      document.removeEventListener('mouseup', onUp)
      document.removeEventListener('touchend', onUp)
    }
  }, [entries])

  const q = normalizeGloss(query)
  const hits = q ? entries.filter(e => normalizeGloss(e.term).includes(q)).slice(0, 12) : entries.slice(0, 12)

  return (
    <>
      <button type="button" className="glossarium-link" onClick={() => setOpen(v => !v)} aria-expanded={open}>
        Glossarium
      </button>
      {open && (
        <div ref={panelRef} className={'glossarium-panel ' + styles.panel} role="dialog" aria-label="Glossarium">
          <div className="glossarium-head">
            <h2>Glossarium</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close Glossarium">×</button>
          </div>
          <p className={styles.intro}>Tap a word to learn more. You can also highlight a word on the page.</p>
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Look up a word" aria-label="Look up a word" />
          <ul>
            {hits.map((e, i) => (
              <li key={e.term + i}><Row entry={e} /></li>
            ))}
            {q && hits.length === 0 && <li className={styles.empty}>We haven’t added this word to the Glossarium yet.</li>}
          </ul>
        </div>
      )}
      {popup && (
        <div ref={popupRef} className={'glossarium-popup ' + styles.popup} style={{ left: popup.x, top: popup.y }} role="status">
          {popup.entry ? <Row entry={popup.entry} /> : (
            <>
              <strong>{popup.term}</strong>
              <p>We haven’t added this word to the Glossarium yet.</p>
            </>
          )}
          <button type="button" onClick={() => setPopup(null)}>Close</button>
        </div>
      )}
    </>
  )
}
