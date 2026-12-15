import type { CSSProperties, ReactNode } from 'react'

export const PURPLE = '#4a1942'
export const CREAM = '#faf8f5'
export const LINE = '#e8e0d8'

export const page: CSSProperties = { maxWidth: 1000, margin: '0 auto', padding: '28px 20px 60px', color: '#2c1810', lineHeight: 1.6 }
export const card: CSSProperties = { background: '#fff', border: '1px solid ' + LINE, borderRadius: 8, padding: 20, marginBottom: 20 }
export const muted: CSSProperties = { color: '#6b5a4e', fontSize: 14 }
export const link: CSSProperties = { color: PURPLE }
export const grid: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }
export const btn: CSSProperties = { background: PURPLE, color: '#fff', border: 'none', padding: '9px 16px', borderRadius: 6, cursor: 'pointer', fontFamily: 'inherit', fontSize: 15 }
export const input: CSSProperties = { padding: '9px 10px', border: '1px solid #cdbfb2', borderRadius: 6, fontFamily: 'inherit', fontSize: 15, width: '100%', boxSizing: 'border-box' }

export function H1({ children }: { children: ReactNode }) {
  return <h1 style={{ color: PURPLE, margin: '0 0 8px' }}>{children}</h1>
}
export function H2({ children }: { children: ReactNode }) {
  return <h2 style={{ color: PURPLE, fontSize: 22, margin: '28px 0 10px' }}>{children}</h2>
}
export function Card({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ ...card, ...style }}>{children}</div>
}
export function Source({ url, label = 'Source' }: { url: string; label?: string }) {
  return <p style={muted}>{label}: <a href={url.split(' ')[0]} style={link} target="_blank" rel="noreferrer">{url}</a></p>
}
export function Facts({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl style={{ margin: 0 }}>
      {items.map(f => (
        <div key={f.label} style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 12, padding: '8px 0', borderTop: '1px solid ' + LINE }}>
          <dt style={{ fontWeight: 600, color: PURPLE }}>{f.label}</dt>
          <dd style={{ margin: 0 }}>{f.value}</dd>
        </div>
      ))}
    </dl>
  )
}
