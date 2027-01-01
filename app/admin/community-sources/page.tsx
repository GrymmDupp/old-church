import { SOURCE_MAP, CODEX_URL } from '@/lib/community/site'
import { SNAPSHOT } from '@/lib/community/codex'
import { RESOURCE_CONFLICTS, RESOURCE_CATEGORIES, PHOTO_STATS } from '@/lib/community/resources'
import { GUILD_INFO, GUILD_CONFLICTS } from '@/lib/community/guild-drive'
import { CEVENTS } from '@/lib/community/events'
import { DRIVE_MAP, DRIVE_SKIPPED } from '@/lib/community/drive-sources'
import { OPEN_SOURCE_ITEMS, PLATE_SOURCE_NOTE } from '@/lib/community/sources-punch-list'
import { currentCalendarName } from '@/lib/community/calendar-dates'
import { checkOfficeAccess } from '@/lib/data/admin'
import { AdminDenied } from '../AdminGate'

export const dynamic = 'force-dynamic'

const th: React.CSSProperties = { textAlign: 'left', padding: 8, borderBottom: '1px solid var(--line)', verticalAlign: 'top' }

// Owner-only page: where each public source page lives in the app, and where the two sources disagree.
export default async function CommunitySources() {
  const office = await checkOfficeAccess()
  if (!office.ok) return <AdminDenied check={office} />
  return (
    <main style={{ maxWidth: 1000, margin: '0 auto', padding: '28px 20px 60px', color: 'var(--fg)' }}>
      <p><a href="/admin" style={{ color: 'var(--accent)' }}>Back to the owner area</a></p>
      <h1>Community sources and conflicts</h1>
      <p>Compendium snapshot of {CODEX_URL} taken {new Date(SNAPSHOT.fetchedAt).toLocaleString('en-US', { timeZone: 'America/Detroit' })} (Eastern), {SNAPSHOT.counts.entries} entries, {SNAPSHOT.counts.events} events. Public-site copy fetched 2026-12-15. Refresh the Compendium with <code>node scripts/import-codex.mjs</code>.</p>
      <h2 style={{ color: 'var(--accent)' }}>Where each source lives in the app</h2>
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead><tr><th style={th}>Source</th><th style={th}>In the app</th></tr></thead>
        <tbody>{SOURCE_MAP.map(r => <tr key={r.source}><td style={th}>{r.source}</td><td style={th}>{r.app}{r.note ? <div style={{ color: 'var(--muted)', fontSize: 14 }}>{r.note}</div> : null}</td></tr>)}</tbody>
      </table>
      <h2 style={{ color: 'var(--accent)' }}>Open items (rolling punch list)</h2>
      <p style={{ fontSize: 14 }}>This is a live rolling punch list. Items drop off once they are fixed or resolved, and new open items are added as they come up.</p>
      {OPEN_SOURCE_ITEMS.length === 0 ? (
        <div style={{ border: '1px solid #d4a496', background: 'var(--surface)', borderRadius: 'var(--radius)', padding: 14, marginBottom: 12 }}>
          <strong style={{ color: '#8f5b52' }}>All caught up.</strong> There are no open items right now.
        </div>
      ) : OPEN_SOURCE_ITEMS.map(n => (
        <div key={n.id} style={{ border: '1px solid var(--line)', background: 'var(--surface)', borderRadius: 'var(--radius)', padding: 14, marginBottom: 12 }}>
          <strong>{n.topic}</strong> <span style={{ color: 'var(--muted)', fontSize: 13 }}>· added {n.added}</span>
          <p style={{ margin: '6px 0' }}>{n.detail}</p>
        </div>
      ))}
      <h2 style={{ color: 'var(--accent)' }}>Google Drive sources (read-only)</h2>
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead><tr><th style={th}>Drive</th><th style={th}>In the app</th></tr></thead>
        <tbody>{DRIVE_MAP.map(r => <tr key={r.drive}><td style={th}>{r.drive}</td><td style={th}>{r.app}{r.note ? <div style={{ color: 'var(--muted)', fontSize: 14 }}>{r.note}</div> : null}</td></tr>)}</tbody>
      </table>
      <h3 style={{ color: 'var(--accent)' }}>Resources: Drive tab vs Compendium</h3>
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead><tr><th style={th}>Shelf</th><th style={th}>Drive</th><th style={th}>Compendium</th><th style={th}>Matched</th><th style={th}>Only Drive</th><th style={th}>Only Compendium</th></tr></thead>
        <tbody>{RESOURCE_CONFLICTS.categories.map(c => <tr key={c.category}><td style={th}>{currentCalendarName(c.name)}</td><td style={th}>{c.drive}</td><td style={th}>{c.codex}</td><td style={th}>{c.matched}</td><td style={th}>{c.onlyDrive.length}</td><td style={th}>{c.onlyCodex.length}</td></tr>)}</tbody>
      </table>
      <p style={{ fontSize: 14 }}>The Compendium was built from this workbook, so the two agree on titles. The Compendium lists {RESOURCE_CONFLICTS.categories.find(c => c.category === 'mantras')?.codex} mantra lines (one per quote); the Drive tab and the “Word Mantras” sheet hold {RESOURCE_CONFLICTS.mantraOverlap.union} words, identical in both. Differences in wording are not tracked line by line; the Resources shelf shows the Drive wording.</p>
      <p style={{ fontSize: 14 }}>Worts A-Z: {RESOURCE_CONFLICTS.wortsCheck.listNames} herb names on the list, {RESOURCE_CONFLICTS.wortsCheck.tabsWithContent} tabs with content imported, {RESOURCE_CONFLICTS.wortsCheck.emptyTabs.length} tabs empty{RESOURCE_CONFLICTS.wortsCheck.emptyTabs.length ? ' (e.g. ' + RESOURCE_CONFLICTS.wortsCheck.emptyTabs.slice(0, 6).join(', ') + ')' : ''}. Names on the list that match no plant: {RESOURCE_CONFLICTS.wortsCheck.listNotInPlants.join(', ') || 'none'}.</p>
      <p style={{ fontSize: 14 }}>{RESOURCE_CATEGORIES.reduce((n, c) => n + c.count, 0)} entries total · {PHOTO_STATS.withPhoto} with a public photograph · {PHOTO_STATS.withPlate} with an imported plate · {PHOTO_STATS.platesReferenced} plates referenced.</p>
      <div style={{ border: '1px solid #d4a496', background: 'var(--surface)', borderRadius: 'var(--radius)', padding: 14, marginBottom: 12 }}><strong>Compendium plates:</strong> {PLATE_SOURCE_NOTE}</div>
      <h3 style={{ color: 'var(--accent)' }}>Guilds: Drive sheet vs Compendium</h3>
      <p style={{ fontSize: 14 }}>{GUILD_INFO.filter(g => g.agrees).length} of {GUILD_INFO.length} descriptions match word for word. Guild sigil art present: {GUILD_INFO.filter(g => g.art).length} of {GUILD_INFO.length} (the Drive folder “Guild Sigil Art” is empty).</p>
      {GUILD_CONFLICTS.map((n, i) => (
        <div key={i} style={{ border: '1px solid var(--line)', background: 'var(--surface)', borderRadius: 'var(--radius)', padding: 14, marginBottom: 12 }}>
          <strong>{n.guild}</strong>: {n.issue}
          {n.drive ? <p style={{ margin: '6px 0' }}><em>Drive:</em> {n.drive}</p> : null}
          {n.codex ? <p style={{ margin: '6px 0' }}><em>Compendium:</em> {n.codex}</p> : null}
        </div>
      ))}
      <h3 style={{ color: 'var(--accent)' }}>Event Media Packs vs Compendium calendar</h3>
      <p style={{ fontSize: 14 }}>{CEVENTS.filter(e => e.pack).length} packs matched by date; {CEVENTS.filter(e => e.pack && !e.codex).length} pack-only. Cover art in Drive: {CEVENTS.reduce((n, e) => n + (e.pack?.images.length ?? 0), 0)} image files, none loadable here.</p>
      {CEVENTS.filter(e => e.conflicts.length).map(e => (
        <div key={e.id} style={{ border: '1px solid var(--line)', background: 'var(--surface)', borderRadius: 'var(--radius)', padding: 14, marginBottom: 12 }}>
          <strong>{e.date} · {e.title}</strong>
          <ul style={{ margin: '6px 0 0' }}>{e.conflicts.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </div>
      ))}
      <h3 style={{ color: 'var(--accent)' }}>Skipped on purpose</h3>
      <ul>{DRIVE_SKIPPED.map(s => <li key={s.item}><strong>{s.item}</strong>: {s.why}</li>)}</ul>
    </main>
  )
}
