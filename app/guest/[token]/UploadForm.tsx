'use client'

import { useRef, useState, useTransition } from 'react'
import { uploadGuestPhotoAction } from './actions'

export default function UploadForm({ token }: { token: string }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const ref = useRef<HTMLFormElement>(null)

  return (
    <form
      ref={ref}
      onSubmit={e => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        start(async () => {
          const r = await uploadGuestPhotoAction(token, fd)
          setMsg({ ok: r.ok, text: r.message })
          if (r.ok) ref.current?.reset()
        })
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
    >
      <input name="name" placeholder="Your name" style={{ padding: 10, border: '1px solid var(--line)', borderRadius: 4 }} required />
      <input name="caption" placeholder="Caption (optional)" style={{ padding: 10, border: '1px solid var(--line)', borderRadius: 4 }} />
      <input name="photo" type="file" accept="image/*" style={{ padding: 8 }} required />
      <button type="submit" disabled={pending} style={{ background: 'var(--btn-bg)', color: 'var(--btn-fg)', padding: '12px', border: 'none', borderRadius: 'var(--radius)', cursor: 'pointer' }}>
        {pending ? 'Uploading…' : 'Upload Photo'}
      </button>
      {msg && <p role="status" style={{ color: msg.ok ? 'var(--fg)' : 'var(--danger)' }}>{msg.text}</p>}
    </form>
  )
}
