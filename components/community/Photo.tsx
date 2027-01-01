import type { Resource } from '@/lib/community/resources'
import { colorSwatch } from '@/lib/community/codex'
import { muted, link } from './ui'

/** Original plate (when imported) or the public photograph the sheet links (Wikipedia / Wikimedia Commons). */
export default function Photo({ r, size = 220 }: { r: Resource; size?: number }) {
  const src = r.plate ?? r.photo
  if (!src) {
    const swatch = r.category === 'colors' ? colorSwatch(r.title) : undefined
    return swatch ? <div aria-label={r.title + ' color swatch'} style={{ width: '100%', maxWidth: size, height: 96, borderRadius: 'var(--radius)', background: swatch, border: '1px solid var(--line)', margin: '0 0 16px' }} /> : null
  }
  return (
    <figure style={{ margin: '0 0 16px' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={r.title} width={size} loading="lazy" referrerPolicy="no-referrer" style={{ maxWidth: '100%', height: 'auto', borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--surface)' }} />
      <figcaption style={muted}>
        {r.imageCredit ? r.imageCredit : r.plate ? 'Original plate.' : 'Public photograph from Wikipedia / Wikimedia Commons.'}
        {r.imageCreditUrl ? <> · <a href={r.imageCreditUrl} style={link} target="_blank" rel="noreferrer">Source</a></> : null}
        {r.licenseUrl ? <> · <a href={r.licenseUrl} style={link} target="_blank" rel="license noreferrer">Licence</a></> : null}
        {r.sourceUrl ? <> <a href={r.sourceUrl} style={link} target="_blank" rel="noreferrer">Source page and licence</a></> : null}
      </figcaption>
    </figure>
  )
}
