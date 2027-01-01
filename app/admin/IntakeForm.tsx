'use client'

import { useState, useTransition } from 'react'
import { createBookingAction } from './actions'

// Owner intake for a new inquiry / tour. Bookings start before any deposit; couple app
// access is only granted later, when a deposit is recorded and the booking moves to Booked.
export default function IntakeForm() {
  const empty = { coupleNames: '', email: '', phone: '', eventDate: '', ceremonyTime: '', packageTier: '', baseRate: 0, stage: 'inquiry' as 'inquiry' | 'tour' }
  const [form, setForm] = useState(empty)
  const [msg, setMsg] = useState('')
  const [pending, start] = useTransition()

  return (
    <details style={{ marginTop: 32 }}>
      <summary style={{ cursor: 'pointer', color: 'var(--accent)', fontSize: 20 }}>New inquiry / intake</summary>
      <form
        onSubmit={e => {
          e.preventDefault()
          start(async () => {
            const r = await createBookingAction(form)
            setMsg(r.ok ? (r.message ?? 'Saved.') : r.error)
            if (r.ok) setForm(empty)
          })
        }}
        style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12, maxWidth: 520 }}
      >
        <input placeholder="Couple names" value={form.coupleNames} onChange={e => setForm({ ...form, coupleNames: e.target.value })} required style={{ padding: 8 }} />
        <input type="email" placeholder="Primary email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required style={{ padding: 8 }} />
        <input placeholder="Primary phone" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} style={{ padding: 8 }} />
        <input type="date" value={form.eventDate} onChange={e => setForm({ ...form, eventDate: e.target.value })} style={{ padding: 8 }} />
        <input placeholder="Ceremony time" value={form.ceremonyTime} onChange={e => setForm({ ...form, ceremonyTime: e.target.value })} style={{ padding: 8 }} />
        <input placeholder="Package" value={form.packageTier} onChange={e => setForm({ ...form, packageTier: e.target.value })} style={{ padding: 8 }} />
        <label>Package rate: $<input type="number" value={form.baseRate || ''} onChange={e => setForm({ ...form, baseRate: Number(e.target.value) })} style={{ padding: 6, width: 100 }} /></label>
        <label>Start in: <select value={form.stage} onChange={e => setForm({ ...form, stage: e.target.value as 'inquiry' | 'tour' })}><option value="inquiry">Inquiry</option><option value="tour">Tour</option></select></label>
        <button type="submit" disabled={pending} style={{ background: 'var(--btn-bg)', color: 'var(--btn-fg)', padding: 10, border: 'none', borderRadius: 'var(--radius)', cursor: 'pointer' }}>Add to tracker</button>
        {msg && <p role="status">{msg}</p>}
      </form>
    </details>
  )
}
