'use client'

import { useEffect, useState } from 'react'

type GlossEntry = { term: string; definition: string }

export default function Glossarium() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [entries, setEntries] = useState<GlossEntry[]>([])
  const [popup, setPopup] = useState<{ term: string; definition: string; x: number; y: number } | null>(null)

  useEffect(() => {
    fetch('/glossarium.json')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setEntries(d) })
      .catch(() => {})
  }, [])

  useEffect(() => {
    const onUp = () => {
      const sel = window.getSelection()
      const text = sel?.toString().trim() ?? ''
      if (!text || text.length > 60 || text.split(/\s+/).length > 4) {
        setPopup(null)
        return
      }
      const hit = entries.find(e => e.term.toLowerCase() === text.toLowerCase())
      const range = sel && sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null
      setPopup({
        term: text,
        definition: hit ? hit.definition : 'We haven’t added this word to the Glossarium yet.',
        x: range ? Math.min(window.innerWidth - 280, Math.max(8, range.left)) : 16,
        y: range ? Math.min(window.innerHeight - 120, range.bottom + 8) : 80,
      })
    }
    document.addEventListener('mouseup', onUp)
    document.addEventListener('touchend', onUp)
    return () => {
      document.removeEventListener('mouseup', onUp)
      document.removeEventListener('touchend', onUp)
    }
  }, [entries])

  const q = query.trim().toLowerCase()
  const hits = q ? entries.filter(e => e.term.toLowerCase().includes(q)).slice(0, 12) : entries.slice(0, 12)

  return (
    <>
      <button type="button" className="glossarium-link" onClick={() => setOpen(v => !v)} aria-expanded={open}>
        Glossarium
      </button>
      {open && (
        <div className="glossarium-panel" role="dialog" aria-label="Glossarium">
          <div className="glossarium-head">
            <strong>Glossarium</strong>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close Glossarium">×</button>
          </div>
          <p>Words from The Purple Door Compendium. You can also highlight a word on the page.</p>
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Look up a word" aria-label="Look up a word" />
          <ul>
            {hits.map(e => (
              <li key={e.term}><strong>{e.term}</strong> — {e.definition}</li>
            ))}
            {q && hits.length === 0 && <li>We haven’t added this word to the Glossarium yet.</li>}
          </ul>
        </div>
      )}
      {popup && (
        <div className="glossarium-popup" style={{ left: popup.x, top: popup.y }} role="status">
          <strong>{popup.term}</strong>
          <p>{popup.definition}</p>
          <button type="button" onClick={() => setPopup(null)}>Close</button>
        </div>
      )}
    </>
  )
}
