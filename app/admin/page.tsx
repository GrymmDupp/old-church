'use client'

import { useState } from 'react'

export default function AdminIntake() {
  const [form, setForm] = useState({
    coupleNames: '',
    email: '',
    phone: '',
    eventDate: '',
    ceremonyTime: '',
    packageTier: 'Intimate Chapel',
    baseRate: 650,
    deposit: 100
  })
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    // In production: create Supabase record, send receipt email, add Calendar event, generate share tokens
  }

  if (submitted) {
    return (
      <main style={{ fontFamily: 'Georgia, serif', maxWidth: 700, margin: '40px auto', padding: 20, color: '#2c1810' }}>
        <h1 style={{ color: '#4a1942' }}>Booking Created</h1>
        <p>Client record created for <strong>{form.coupleNames}</strong>.</p>
        <ul>
          <li>Deposit receipt email queued</li>
          <li>Google Calendar event + milestones scheduled</li>
          <li>Couple account ready (login sent after deposit confirmation)</li>
          <li>Guest & vendor share links generated</li>
        </ul>
        <p>Stage: Initial Booking & Deposit</p>
        <a href="/dashboard" style={{ color: '#4a1942' }}>View couple dashboard preview →</a>
      </main>
    )
  }

  return (
    <main style={{ fontFamily: 'Georgia, serif', maxWidth: 700, margin: '40px auto', padding: 20, color: '#2c1810' }}>
      <h1 style={{ color: '#4a1942' }}>New Booking Intake</h1>
      <p>Owner form — creates client record after deposit is secured.</p>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 24 }}>
        <input placeholder="Couple names" value={form.coupleNames} onChange={(e) => setForm({ ...form, coupleNames: e.target.value })} required style={{ padding: 10 }} />
        <input type="email" placeholder="Primary email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required style={{ padding: 10 }} />
        <input placeholder="Primary phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} style={{ padding: 10 }} />
        <input type="date" value={form.eventDate} onChange={(e) => setForm({ ...form, eventDate: e.target.value })} required style={{ padding: 10 }} />
        <input placeholder="Ceremony time" value={form.ceremonyTime} onChange={(e) => setForm({ ...form, ceremonyTime: e.target.value })} style={{ padding: 10 }} />
        <select value={form.packageTier} onChange={(e) => setForm({ ...form, packageTier: e.target.value })} style={{ padding: 10 }}>
          <option>Intimate Chapel</option>
          <option>Full Chapel + Gardens</option>
          <option>Custom</option>
        </select>
        <label>Base rate: $<input type="number" value={form.baseRate} onChange={(e) => setForm({ ...form, baseRate: Number(e.target.value) })} style={{ padding: 8, width: 100 }} /></label>
        <label>Deposit: $<input type="number" value={form.deposit} onChange={(e) => setForm({ ...form, deposit: Number(e.target.value) })} style={{ padding: 8, width: 100 }} /></label>
        <button type="submit" style={{ background: '#4a1942', color: '#fff', padding: 14, border: 'none', borderRadius: 6, cursor: 'pointer', marginTop: 8 }}>
          Create Booking & Issue App Access
        </button>
      </form>
    </main>
  )
}
