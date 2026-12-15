import { SOURCE_MAP, SOURCE_NOTES, CODEX_URL } from '@/lib/community/site'
import { SNAPSHOT } from '@/lib/community/codex'

export const dynamic = 'force-dynamic'

const th: React.CSSProperties = { textAlign: 'left', padding: 8, borderBottom: '1px solid #e8e0d8', verticalAlign: 'top' }

// Owner-only page: where each public source page lives in the app, and where the two sources disagree.
export default function CommunitySources() {
  return (
    <main style={{ maxWidth: 1000, margin: '0 auto', padding: '28px 20px 60px', color: '#2c1810' }}>
      <p><a href="/admin" style={{ color: '#4a1942' }}>Back to the tracker</a></p>
      <h1 style={{ color: '#4a1942' }}>Community sources and conflicts</h1>
      <p>Codex snapshot of {CODEX_URL} taken {new Date(SNAPSHOT.fetchedAt).toLocaleString('en-US', { timeZone: 'America/Detroit' })} (Eastern), {SNAPSHOT.counts.entries} entries, {SNAPSHOT.counts.events} events. Public-site copy fetched 2026-12-15. Refresh the Codex with <code>node scripts/import-codex.mjs</code>.</p>
      <h2 style={{ color: '#4a1942' }}>Where each source lives in the app</h2>
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead><tr><th style={th}>Source</th><th style={th}>In the app</th></tr></thead>
        <tbody>{SOURCE_MAP.map(r => <tr key={r.source}><td style={th}>{r.source}</td><td style={th}>{r.app}{r.note ? <div style={{ color: '#6b5a4e', fontSize: 14 }}>{r.note}</div> : null}</td></tr>)}</tbody>
      </table>
      <h2 style={{ color: '#4a1942' }}>Conflicts and gaps between the two sources</h2>
      <p style={{ fontSize: 14 }}>Nothing below was resolved by guessing. Each item says what the app does for now; please decide.</p>
      {SOURCE_NOTES.map(n => (
        <div key={n.topic} style={{ border: '1px solid #e8e0d8', background: '#fff', borderRadius: 8, padding: 14, marginBottom: 12 }}>
          <strong>{n.topic}</strong>
          <p style={{ margin: '6px 0' }}><em>Public site:</em> {n.squarespace}</p>
          <p style={{ margin: '6px 0' }}><em>Codex:</em> {n.codex}</p>
          <p style={{ margin: '6px 0' }}><em>In the app:</em> {n.handling}</p>
        </div>
      ))}
    </main>
  )
}
