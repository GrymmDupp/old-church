import { PURPLE } from './ui'

/** Guild sigil. Shows the real art when public/community/guilds/<guild-id>.webp exists (see scripts/import-guild-art.mjs),
 *  otherwise a plain placeholder with the guild's initial. Never an invented sigil. */
export default function Sigil({ name, art, size = 96 }: { name: string; art: string | null; size?: number }) {
  if (art) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={art} alt={name + ' Guild sigil'} width={size} height={size} style={{ borderRadius: '50%', objectFit: 'cover' }} />
  }
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={name + ' Guild sigil art not added yet'}>
      <circle cx="50" cy="50" r="46" style={{ fill: 'var(--bg)', stroke: PURPLE }} strokeWidth="2" strokeDasharray="4 4" />
      <circle cx="50" cy="50" r="34" style={{ fill: PURPLE }} opacity="0.92" />
      <text x="50" y="62" textAnchor="middle" fontSize="34" style={{ fill: 'var(--btn-fg)', fontFamily: 'var(--font-display)' }}>{name.slice(0, 1)}</text>
    </svg>
  )
}
