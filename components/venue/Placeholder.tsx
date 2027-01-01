import type { Placeholder } from '@/lib/venue'

/** Visible marker for venue details the church has not confirmed. */
export default function PlaceholderNote({ p }: { p: Placeholder }) {
  return (
    <div data-placeholder={p.key} style={{ border: '1px dashed var(--warn)', background: 'var(--raised)', borderRadius: 'var(--radius)', padding: '10px 12px', margin: '8px 0' }}>
      <strong>{p.label}</strong>{' '}
      <span style={{ background: 'var(--raised)', color: 'var(--warn)', borderRadius: 10, padding: '1px 8px', fontSize: 12 }}>To be confirmed</span>
      <div style={{ marginTop: 4 }}>{p.text}</div>
    </div>
  )
}
