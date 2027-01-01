import { Card } from './ui'
import { TOXIC_BADGE } from '@/lib/community/purple-door'

/** Small badge for cards and lists: toxic / baneful entries. */
export function ToxicBadge() {
  return (
    <span role="note" style={{ display: 'inline-block', marginLeft: 8, padding: '1px 8px', borderRadius: 999, border: '1px solid var(--danger)', color: 'var(--danger)', fontSize: 12, fontWeight: 700, letterSpacing: 0.3, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
      ⚠ {TOXIC_BADGE}
    </span>
  )
}

/** Banner on a toxic / baneful entry page. */
export function ToxicBanner({ warning }: { warning?: string }) {
  return (
    <Card style={{ borderColor: 'var(--danger)', borderWidth: 2, background: 'var(--raised)' }}>
      <strong style={{ color: 'var(--danger)', fontSize: 18 }}>⚠ Do not ingest.</strong>{' '}
      <span>{warning ?? 'Toxic / baneful. Lore and identification only; never ingest, burn or prepare.'}</span>
    </Card>
  )
}

/** Cultural care notice on deity pages. */
export function CultureNotice({ text }: { text: string }) {
  return (
    <Card style={{ borderColor: 'var(--warn)', background: 'var(--raised)' }}>
      <strong style={{ color: 'var(--warn)' }}>Cultural care · learned, not taken.</strong>{' '}
      <span>{text.replace(/^Learned, not taken\.\s*/i, '')}</span>
    </Card>
  )
}
