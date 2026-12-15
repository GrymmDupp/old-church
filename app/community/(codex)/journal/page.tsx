import { page, H1, Card, muted, btn, input, card } from '@/components/community/ui'
import { listJournal } from '@/lib/data/community'
import { PATH_JOURNAL } from '@/lib/community/library'
import { peaceFor } from '@/lib/community/codex'
import { removeJournal, saveJournal } from '../actions'

export const dynamic = 'force-dynamic'

export default async function Journal({ searchParams }: { searchParams: { saved?: string; error?: string; prompt?: string } }) {
  const entries = await listJournal()
  const peace = peaceFor()
  const prompt = (searchParams.prompt ?? '').slice(0, 300)
  const prompts = [...(peace ? ['Today’s Pause for Peace: ' + peace.title + '. What does it ask of me?'] : []), ...PATH_JOURNAL.columns.slice(1).map(c => c + ':')]
  return (
    <main style={page}>
      <H1>Your journal</H1>
      <p style={muted}>Private to you. Not shared with other members, guilds, couples or the owner.</p>
      <details open={!!prompt} style={{ ...card, padding: 14 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Prompts</summary>
        <p style={muted}>{PATH_JOURNAL.intro} The prompts follow the “Path journal” page of the Purple Door Data Base.</p>
        <ul style={{ margin: 0 }}>{prompts.map(p => <li key={p}><a href={'/community/journal?prompt=' + encodeURIComponent(p)} style={{ color: 'var(--accent)' }}>{p}</a></li>)}</ul>
      </details>
      <form action={saveJournal} style={{ ...card, display: 'grid', gap: 10 }}>
        <input name="title" placeholder="Title (optional)" maxLength={200} style={input} />
        <textarea name="body" placeholder="What are you noticing?" defaultValue={prompt ? prompt + '\n' : undefined} rows={5} required maxLength={20000} style={{ ...input, resize: 'vertical' }} />
        <div><button type="submit" style={btn}>Save entry</button>{' '}
          {searchParams.saved ? <span style={muted}>Saved.</span> : null}
          {searchParams.error ? <span style={{ color: 'var(--danger)' }}>{searchParams.error}</span> : null}</div>
      </form>
      {entries.length === 0 ? <p style={muted}>No entries yet.</p> : entries.map(e => (
        <Card key={e.id}>
          <div style={muted}>{new Date(e.createdAt).toLocaleString('en-US', { timeZone: 'America/Detroit', dateStyle: 'medium', timeStyle: 'short' })}</div>
          {e.title ? <strong>{e.title}</strong> : null}
          <p style={{ whiteSpace: 'pre-wrap', margin: '6px 0 10px' }}>{e.body}</p>
          <form action={removeJournal}>
            <input type="hidden" name="id" value={e.id} />
            <button type="submit" style={{ ...btn, background: 'var(--surface)', color: 'var(--danger)', border: '1px solid var(--danger)', padding: '4px 10px', fontSize: 13 }}>Delete</button>
          </form>
        </Card>
      ))}
    </main>
  )
}
