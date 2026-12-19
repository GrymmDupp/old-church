import { page, H1, H2, Card, muted, btn, input, card, link } from '@/components/community/ui'
import { listBosJournal, listBookmarks, JOURNAL_ENTRY_TYPES } from '@/lib/data/pagan-features'
import { PATH_JOURNAL } from '@/lib/community/library'
import { peaceFor, entry, guildName } from '@/lib/community/codex'
import { getSkySnapshot, MOON_GLYPH, type MoonPhaseName } from '@/lib/community/sky'
import { removeJournal } from '../actions'
import { saveBosJournalAction, toggleBookmarkAction } from '../pagan-actions'

export const dynamic = 'force-dynamic'

const MOON_OPTIONS: MoonPhaseName[] = [
  'New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous',
  'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent',
]

function bookmarkHref(kind: 'codex' | 'guild' | 'zine', targetId: string): { label: string; href: string } {
  if (kind === 'codex') {
    const e = entry(targetId)
    if (e) return { label: e.title, href: '/community/codex/' + e.collection + '/' + e.id }
    return { label: targetId, href: '/community/search?q=' + encodeURIComponent(targetId) }
  }
  if (kind === 'guild') {
    const g = entry(targetId)
    return { label: g ? guildName(g) : targetId, href: '/community/guilds/' + targetId }
  }
  return { label: targetId, href: '/community/library/' + encodeURIComponent(targetId) }
}

export default async function Journal({
  searchParams,
}: {
  searchParams: { saved?: string; error?: string; prompt?: string; q?: string; type?: string; moon?: string; tag?: string }
}) {
  const [entries, bookmarks] = await Promise.all([
    listBosJournal({ q: searchParams.q, type: searchParams.type, moonPhase: searchParams.moon, tag: searchParams.tag }),
    listBookmarks(),
  ])
  const peace = peaceFor()
  const sky = getSkySnapshot()
  const prompt = (searchParams.prompt ?? '').slice(0, 300)
  const prompts = [...(peace ? ['Today’s Pause for Peace: ' + peace.title + '. What does it ask of me?'] : []), ...PATH_JOURNAL.columns.slice(1).map(c => c + ':')]

  const codexBm = bookmarks.filter(b => b.targetKind === 'codex')
  const guildBm = bookmarks.filter(b => b.targetKind === 'guild')
  const zineBm = bookmarks.filter(b => b.targetKind === 'zine')

  return (
    <main style={page}>
      <H1>My Book of Shadows &amp; Journal</H1>
      <p style={muted}>
        Strictly private to you. Other members, guilds, and even admins cannot read your entries or bookmarks.
      </p>

      <details open={!!prompt} style={{ ...card, padding: 14 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Writing prompts</summary>
        <p style={muted}>{PATH_JOURNAL.intro} The prompts follow the “Path journal” page of the Purple Door Data Base.</p>
        <ul style={{ margin: 0 }}>
          {prompts.map(p => (
            <li key={p}><a href={'/community/journal?prompt=' + encodeURIComponent(p)} style={{ color: 'var(--accent)' }}>{p}</a></li>
          ))}
        </ul>
      </details>

      <form action={saveBosJournalAction} style={{ ...card, display: 'grid', gap: 10 }}>
        <strong>New entry</strong>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
            Entry type
            <select name="entryType" defaultValue="note" style={input}>
              {JOURNAL_ENTRY_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
            Date
            <input type="date" name="entryDate" defaultValue={sky.localDate} style={input} />
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
            Moon phase (auto-tagged)
            <select name="moonPhase" defaultValue={sky.moon.phase} style={input}>
              <option value="">None / clear</option>
              {MOON_OPTIONS.map(m => <option key={m} value={m}>{MOON_GLYPH[m]} {m}</option>)}
            </select>
            <input type="hidden" name="moonIllumination" value={String(sky.moon.illuminationPct)} />
          </label>
        </div>

        <input name="title" placeholder="Title (optional)" maxLength={200} style={input} />
        <textarea
          name="body"
          placeholder="What are you noticing? Ritual notes, dreams, tarot pulls, study reflections…"
          defaultValue={prompt ? prompt + '\n' : undefined}
          rows={5}
          required
          maxLength={20000}
          style={{ ...input, resize: 'vertical' }}
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          <input name="tags" placeholder="Tags (comma-separated, e.g. yule, mugwort, tarot)" style={input} />
          <input name="linkedEntryIds" placeholder="Linked Codex IDs (optional, e.g. plant--mugwort)" style={input} />
        </div>

        <div>
          <button type="submit" style={btn}>Save to Book of Shadows</button>{' '}
          {searchParams.saved ? <span style={{ color: 'var(--accent)', fontSize: 14 }}>Saved.</span> : null}
          {searchParams.error ? <span style={{ color: 'var(--danger)', fontSize: 14 }}>{searchParams.error}</span> : null}
        </div>
      </form>

      <H2>Saved Bookmarks ({bookmarks.length})</H2>
      {bookmarks.length === 0 ? (
        <p style={muted}>
          No saved items yet. Tap “Save to Book of Shadows” on any <a href="/community/codex" style={link}>Codex entry</a>,{' '}
          <a href="/community/guilds" style={link}>Guild</a>, or <a href="/community/library" style={link}>eZine issue</a>.
        </p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, marginBottom: 20 }}>
          {[
            { label: 'Codex entries', items: codexBm },
            { label: 'Guilds', items: guildBm },
            { label: 'eZine issues', items: zineBm },
          ].filter(g => g.items.length > 0).map(group => (
            <Card key={group.label} style={{ marginBottom: 0 }}>
              <strong>{group.label} ({group.items.length})</strong>
              <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0', display: 'grid', gap: 6 }}>
                {group.items.map(b => {
                  const target = bookmarkHref(b.targetKind, b.targetId)
                  return (
                    <li key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <a href={target.href} style={link}>{target.label}</a>
                      <form action={toggleBookmarkAction}>
                        <input type="hidden" name="targetKind" value={b.targetKind} />
                        <input type="hidden" name="targetId" value={b.targetId} />
                        <input type="hidden" name="returnTo" value="/community/journal" />
                        <button type="submit" aria-label={'Remove ' + target.label} style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', fontSize: 12 }}>✕</button>
                      </form>
                    </li>
                  )
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}

      <H2>Entries ({entries.length})</H2>
      <form method="get" action="/community/journal" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <input name="q" defaultValue={searchParams.q ?? ''} placeholder="Search entries…" style={{ ...input, flex: '1 1 180px' }} />
        <select name="type" defaultValue={searchParams.type ?? ''} style={{ ...input, width: 'auto' }}>
          <option value="">All types</option>
          {JOURNAL_ENTRY_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <select name="moon" defaultValue={searchParams.moon ?? ''} style={{ ...input, width: 'auto' }}>
          <option value="">All moon phases</option>
          {MOON_OPTIONS.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        <button type="submit" style={{ ...btn, padding: '8px 14px' }}>Filter</button>
        {(searchParams.q || searchParams.type || searchParams.moon || searchParams.tag) ? (
          <a href="/community/journal" style={{ ...link, alignSelf: 'center', fontSize: 13 }}>Clear</a>
        ) : null}
      </form>

      {entries.length === 0 ? (
        <p style={muted}>No matching entries yet.</p>
      ) : entries.map(e => (
        <Card key={e.id}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 13, color: 'var(--muted)' }}>
            <span>
              {e.entryDate || new Date(e.createdAt).toLocaleDateString('en-US', { timeZone: 'America/Detroit', dateStyle: 'medium' })}
              {' · '}
              <strong style={{ color: 'var(--accent)', textTransform: 'capitalize' }}>{e.entryType}</strong>
            </span>
            {e.moonPhase ? (
              <span>{MOON_GLYPH[e.moonPhase] ?? ''} {e.moonPhase}{e.moonIllumination != null ? ` · ${e.moonIllumination}%` : ''}</span>
            ) : null}
          </div>
          {e.title ? <div style={{ fontWeight: 600, fontSize: 17, marginTop: 4 }}>{e.title}</div> : null}
          <p style={{ whiteSpace: 'pre-wrap', margin: '6px 0 10px' }}>{e.body}</p>
          {e.tags.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
              {e.tags.map(t => (
                <a key={t} href={'/community/journal?tag=' + encodeURIComponent(t)} style={{ fontSize: 12, padding: '2px 8px', borderRadius: 999, border: '1px solid var(--line)', color: 'var(--muted)', textDecoration: 'none' }}>
                  #{t}
                </a>
              ))}
            </div>
          ) : null}
          {e.linkedEntryIds.length > 0 ? (
            <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 8 }}>
              Linked Codex: {e.linkedEntryIds.join(', ')}
            </div>
          ) : null}
          <form action={removeJournal}>
            <input type="hidden" name="id" value={e.id} />
            <button type="submit" style={{ ...btn, background: 'var(--surface)', color: 'var(--danger)', border: '1px solid var(--danger)', padding: '4px 10px', fontSize: 13 }}>Delete</button>
          </form>
        </Card>
      ))}
    </main>
  )
}
