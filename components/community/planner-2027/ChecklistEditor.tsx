'use client'

import { useState } from 'react'
import type { ChecklistItem } from '@/lib/planner-2027/types'

export default function ChecklistEditor({
  label,
  placeholder,
  items,
  onChange,
  showDateInput = false,
  datePlaceholder = 'Date or time (optional)',
  emptyText = 'Your checklist is empty. Add your first item whenever you’re ready.',
}: {
  label: string
  placeholder: string
  items: ChecklistItem[]
  onChange: (next: ChecklistItem[]) => void
  showDateInput?: boolean
  datePlaceholder?: string
  emptyText?: string
}) {
  const [text, setText] = useState('')
  const [date, setDate] = useState('')

  function addItem() {
    const trimmed = text.trim()
    if (!trimmed) return
    const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random())
    onChange([
      ...items,
      { id, text: trimmed, done: false, ...(showDateInput && date.trim() ? { date: date.trim() } : {}) },
    ])
    setText('')
    setDate('')
  }

  function toggleItem(id: string) {
    onChange(items.map(it => (it.id === id ? { ...it, done: !it.done } : it)))
  }

  function removeItem(id: string) {
    onChange(items.filter(it => it.id !== id))
  }

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <label style={{ fontSize: 13, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#d4a496' }}>
        {label}
      </label>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addItem()
            }
          }}
          placeholder={placeholder}
          style={{
            flex: '1 1 180px',
            padding: '8px 10px',
            borderRadius: 10,
            border: '1px solid rgba(212, 164, 150, 0.28)',
            background: 'rgba(19, 6, 24, 0.6)',
            color: '#fcf4f3',
            fontFamily: 'inherit',
            fontSize: 14,
          }}
        />
        {showDateInput && (
          <input
            value={date}
            onChange={e => setDate(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addItem()
              }
            }}
            placeholder={datePlaceholder}
            style={{
              flex: '0 1 160px',
              padding: '8px 10px',
              borderRadius: 10,
              border: '1px solid rgba(212, 164, 150, 0.28)',
              background: 'rgba(19, 6, 24, 0.6)',
              color: '#fcf4f3',
              fontFamily: 'inherit',
              fontSize: 14,
            }}
          />
        )}
        <button
          type="button"
          onClick={addItem}
          style={{
            background: '#8f5b52',
            color: '#fcf4f3',
            border: '1px solid rgba(212, 164, 150, 0.4)',
            borderRadius: 10,
            padding: '8px 14px',
            fontFamily: 'inherit',
            fontSize: 14,
            cursor: 'pointer',
          }}
        >
          Add
        </button>
      </div>

      {items.length === 0 ? (
        <p style={{ margin: 0, fontSize: 13, color: '#cbbdd0', opacity: 0.78 }}>{emptyText}</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
          {items.map(item => (
            <li
              key={item.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '7px 10px',
                borderRadius: 10,
                background: 'rgba(54, 32, 62, 0.65)',
                border: '1px solid rgba(212, 164, 150, 0.18)',
              }}
            >
              <button
                type="button"
                onClick={() => toggleItem(item.id)}
                aria-label={item.done ? 'Mark incomplete: ' + item.text : 'Mark complete: ' + item.text}
                style={{
                  width: 20,
                  height: 20,
                  flexShrink: 0,
                  borderRadius: 6,
                  border: '1px solid rgba(212, 164, 150, 0.55)',
                  background: item.done ? '#8f5b52' : 'rgba(19, 6, 24, 0.55)',
                  color: '#fcf4f3',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                {item.done ? '✓' : ''}
              </button>
              <span
                style={{
                  flex: 1,
                  fontSize: 14,
                  color: '#fcf4f3',
                  textDecoration: item.done ? 'line-through' : 'none',
                  opacity: item.done ? 0.65 : 1,
                }}
              >
                {item.text}
                {item.date ? (
                  <span style={{ marginLeft: 8, fontSize: 12, color: '#d4a496' }}>({item.date})</span>
                ) : null}
              </span>
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                aria-label={'Remove ' + item.text}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#cbbdd0',
                  cursor: 'pointer',
                  fontSize: 16,
                  padding: '0 4px',
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
