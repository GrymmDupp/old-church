'use client'

import { useState } from 'react'
import { containsMarketplaceLink, OUTSIDE_STORE_NOTE } from '@/lib/beyond-the-veil/maker-links'

export default function MakerLinkField({
  id,
  name,
  label,
  placeholder,
  defaultValue = '',
  multiline = false,
  hint,
}: {
  id: string
  name: string
  label: string
  placeholder?: string
  defaultValue?: string
  multiline?: boolean
  hint?: string
}) {
  const [outside, setOutside] = useState(() => containsMarketplaceLink(defaultValue))
  const common = {
    id,
    name,
    placeholder,
    defaultValue,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setOutside(containsMarketplaceLink(e.currentTarget.value)),
    'aria-describedby': id + '-note',
  }
  return (
    <div className="btv-field" style={{ fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}>
      <label htmlFor={id}>{label}</label>
      {multiline ? <textarea {...common} /> : <input {...common} type="url" />}
      <div id={id + '-note'}>
        {outside ? (
          <span role="status" className="btv-muted" style={{ fontSize: '0.95rem' }}>
            {OUTSIDE_STORE_NOTE} Only our shop team will see that link when you save.
          </span>
        ) : hint ? (
          <span className="btv-muted" style={{ fontSize: '0.9rem' }}>{hint}</span>
        ) : null}
      </div>
    </div>
  )
}
