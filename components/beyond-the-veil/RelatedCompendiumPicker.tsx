'use client'

import { useMemo, useState } from 'react'

export default function RelatedCompendiumPicker({
  choices,
  selected,
}: {
  choices: { id: string; title: string; category: string }[]
  selected: string[]
}) {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<string[]>(selected)
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const base = q
      ? choices.filter(c => c.title.toLowerCase().includes(q) || c.category.toLowerCase().includes(q) || c.id.toLowerCase().includes(q))
      : choices.filter(c => picked.includes(c.id))
    const selectedFirst = [
      ...choices.filter(c => picked.includes(c.id) && !base.includes(c)),
      ...base,
    ]
    return selectedFirst.slice(0, 40)
  }, [choices, picked, query])

  return (
    <fieldset className="btv-related-picker">
      <legend>Related Compendium entries</legend>
      <p>Optional. Choose entries where this item should appear.</p>
      <input type="hidden" name="relatedPresent" value="1" />
      <input
        type="search"
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="Search the Compendium, such as Lavender"
        aria-label="Search Compendium entries"
      />
      {picked.map(id => (
        <input key={id} type="hidden" name="relatedCompendiumIds" value={id} />
      ))}
      <ul>
        {shown.map(c => {
          const on = picked.includes(c.id)
          return (
            <li key={c.id}>
              <label>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => setPicked(prev => on ? prev.filter(x => x !== c.id) : [...prev, c.id].slice(0, 24))}
                />
                <span>{c.title}</span>
                <small>{c.category}</small>
              </label>
            </li>
          )
        })}
      </ul>
      {picked.length > 0 && <p>{picked.length} selected</p>}
    </fieldset>
  )
}
