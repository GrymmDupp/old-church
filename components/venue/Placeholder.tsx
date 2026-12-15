import type { Placeholder } from '@/lib/venue'

/** Visible marker for venue details the church has not confirmed. */
export default function PlaceholderNote({ p }: { p: Placeholder }) {
  return (
    <div data-placeholder={p.key} style={{ border: '1px dashed #b08900', background: '#fffaf0', borderRadius: 6, padding: '10px 12px', margin: '8px 0' }}>
      <strong>{p.label}</strong>{' '}
      <span style={{ background: '#f3e3a8', color: '#5c4600', borderRadius: 10, padding: '1px 8px', fontSize: 12 }}>To be confirmed</span>
      <div style={{ marginTop: 4 }}>{p.text}</div>
    </div>
  )
}
