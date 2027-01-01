'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { saveMakerOwnerEmailAction } from '@/app/beyond-the-veil/admin/makers/actions'

export type MakerOwnerEmailRow = {
  maker_id: string
  studio_name: string
  display_name: string
  owner_email: string | null
  linked: boolean
}

function OwnerEmailRow({ row }: { row: MakerOwnerEmailRow }) {
  const router = useRouter()
  const [email, setEmail] = useState(row.owner_email ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const id = 'owner-email-' + row.maker_id

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const result = await saveMakerOwnerEmailAction(row.maker_id, email)
      setMessage(result.message)
      setError(!result.ok)
      if (result.ok) setEmail(email.trim().toLowerCase())
      router.refresh()
    } catch {
      setMessage('We could not save the email right now. Please try again.')
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li data-owner-maker={row.maker_id} style={{ borderBottom: '1px solid rgba(212,164,150,0.2)', paddingBottom: 16, minWidth: 0 }}>
      <h3 style={{ margin: '0 0 4px' }}>{row.studio_name}</h3>
      {row.display_name !== row.studio_name && <p className="btv-muted" style={{ margin: '0 0 8px' }}>{row.display_name}</p>}
      {row.linked ? (
        <>
          {row.owner_email && <p style={{ margin: '0 0 4px', overflowWrap: 'anywhere' }}>{row.owner_email}</p>}
          <p style={{ margin: 0 }}>Linked to their account.</p>
        </>
      ) : (
        <form onSubmit={save}>
          {row.owner_email && <p style={{ margin: '0 0 8px' }}>Waiting for them to sign in</p>}
          <div className="btv-field">
            <label htmlFor={id}>Owner's email</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <input
                id={id}
                name="ownerEmail"
                type="email"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                maxLength={254}
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="name@example.com"
                style={{ flex: '1 1 200px', minWidth: 0, width: '100%' }}
              />
              <button type="submit" className="btv-btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </form>
      )}
      {message && <p role={error ? 'alert' : 'status'} style={{ margin: '8px 0 0' }}>{message}</p>}
    </li>
  )
}

export default function MakerOwnerEmails({ rows, unavailable = false }: { rows: MakerOwnerEmailRow[]; unavailable?: boolean }) {
  return (
    <section className="btv-panel" id="owner-emails">
      <h2>Owner's email</h2>
      <p className="btv-muted">
        Save the email a maker will use to sign in. Once they confirm that email and sign in, their shop will be ready for them in Maker Studio.
      </p>
      {unavailable ? (
        <p role="alert">We could not load the owners' emails right now. Please refresh the page and try again.</p>
      ) : rows.length === 0 ? (
        <p>Every shop is linked to an account.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 16 }}>
          {rows.map(row => (
            <OwnerEmailRow key={row.maker_id} row={row} />
          ))}
        </ul>
      )}
    </section>
  )
}
