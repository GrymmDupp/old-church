
import type { ReactNode } from 'react'

export type BosIconName = 'pin' | 'audio' | 'document' | 'image' | 'moon'

export default function BosIcon({ name, label, phase }: { name: BosIconName; label?: string; phase?: string }) {
  let shape: ReactNode
  switch (name) {
    case 'pin':
      shape = <>
        <path d="M9 3h6l-1 6 4 4v2H6v-2l4-4-1-6Z" fill="#d4a496" />
        <path d="M12 15v6M8 3h8" />
      </>
      break
    case 'audio':
      shape = <>
        <path d="M9 18V6l10-2v12" />
        <circle cx="6.5" cy="18" r="2.5" fill="#d4a496" />
        <circle cx="16.5" cy="16" r="2.5" fill="#d4a496" />
      </>
      break
    case 'document':
      shape = <>
        <path d="M6 3h8l4 4v14H6z" />
        <path d="M14 3v5h4M9 12h6M9 16h6" />
      </>
      break
    case 'image':
      shape = <>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="8.5" cy="9" r="1.5" />
        <path d="m4 18 5-5 3 3 4-5 4 5" />
      </>
      break
    case 'moon': {
      const p = phase ?? ''
      if (p === 'Full Moon') shape = <circle cx="12" cy="12" r="8" fill="#d4a496" />
      else if (p === 'New Moon') shape = <circle cx="12" cy="12" r="8" />
      else if (p.includes('Crescent')) shape = <><circle cx="12" cy="12" r="8" /><path d={p.startsWith('Waxing') ? 'M12 4a8 8 0 0 1 0 16 10 10 0 0 0 0-16Z' : 'M12 4a8 8 0 0 0 0 16 10 10 0 0 1 0-16Z'} fill="#d4a496" /></>
      else if (p === 'First Quarter') shape = <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16Z" fill="#d4a496" /></>
      else if (p === 'Last Quarter') shape = <><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 0 0 16Z" fill="#d4a496" /></>
      else shape = <><circle cx="12" cy="12" r="8" /><path d={p.startsWith('Waning') ? 'M12 4a8 8 0 0 0 0 16 4 8 0 0 0 0-16Z' : 'M12 4a8 8 0 0 1 0 16 4 8 0 0 1 0-16Z'} fill="#d4a496" /></>
      break
    }
  }
  return (
    <svg
      className="bos-icon"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#8f5b52"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      style={{ display: 'inline-block', verticalAlign: '-2px', marginRight: 5, flexShrink: 0 }}
    >
      {label ? <title>{label}</title> : null}
      {shape}
    </svg>
  )
}
