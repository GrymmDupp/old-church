import { page, H1, Card, muted, btn, input, card } from '@/components/community/ui'
import { listJournal } from '@/lib/data/community'
import { removeJournal, saveJournal } from '../actions'

export const dynamic = 'force-dynamic'

export default async function Journal({ searchParams }: { searchParams: { saved?: string; error?: string } }) {
  const entries = await listJournal()
  return (
    <main style={page}>
      <H1>Your journal</H1>
      <p style={muted}>Private to you. Not shared with other members, guilds, couples or the owner.</p>
      <form action={saveJournal} style={{ ...card, display: 'grid', gap: 10 }}>
        <input name="title" placeholder="Title (optional)" maxLength={200} style={input} />
        <textarea name="body" placeholder="What are you noticing?" rows={5} required maxLength={20000} style={{ ...input, resize: 'vertical' }} />
        <div><button type="submit" style={btn}>Save entry</button>{' '}
          {searchParams.saved ? <span style={muted}>Saved.</span> : null}
          {searchParams.error ? <span style={{ color: '#7a2b2b' }}>{searchParams.error}</span> : null}</div>
      </form>
      {entries.length === 0 ? <p style={muted}>No entries yet.</p> : entries.map(e => (
        <Card key={e.id}>
          <div style={muted}>{new Date(e.createdAt).toLocaleString('en-US', { timeZone: 'America/Detroit', dateStyle: 'medium', timeStyle: 'short' })}</div>
          {e.title ? <strong>{e.title}</strong> : null}
          <p style={{ whiteSpace: 'pre-wrap', margin: '6px 0 10px' }}>{e.body}</p>
          <form action={removeJournal}>
            <input type="hidden" name="id" value={e.id} />
            <button type="submit" style={{ ...btn, background: '#fff', color: '#7a2b2b', border: '1px solid #7a2b2b', padding: '4px 10px', fontSize: 13 }}>Delete</button>
          </form>
        </Card>
      ))}
    </main>
  )
}
