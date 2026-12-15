import type { Resource } from '@/lib/community/resources'
import { muted, link } from './ui'

/** Original plate (when imported) or the public photograph the sheet links (Wikipedia / Wikimedia Commons). */
export default function Photo({ r, size = 220 }: { r: Resource; size?: number }) {
  const src = r.plate ?? r.photo
  if (!src) return null
  return (
    <figure style={{ margin: '0 0 16px' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={r.title} width={size} loading="lazy" referrerPolicy="no-referrer" style={{ maxWidth: '100%', height: 'auto', borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--surface)' }} />
      <figcaption style={muted}>
        {r.plate ? 'Original plate.' : 'Public photograph from Wikipedia / Wikimedia Commons.'}
        {r.sourceUrl ? <> <a href={r.sourceUrl} style={link} target="_blank" rel="noreferrer">Source page and licence</a></> : null}
      </figcaption>
    </figure>
  )
}
