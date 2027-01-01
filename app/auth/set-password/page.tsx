'use client'
import { useState } from 'react'
import { createClient } from '../../../lib/supabase'

export default function SetPassword() {
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const supabase = createClient()
    if (!supabase) return setMessage('We can’t set your password right now. Please try again in a little while.')
    const { error } = await supabase.auth.updateUser({ password })
    if (error) setMessage(error.message)
    else window.location.assign('/auth/continue')
  }

  return (
    <div style={{ maxWidth: 360, margin: '80px auto', color: 'var(--fg)', padding: '0 16px' }}>
      <h1>Choose a password</h1>
      <form onSubmit={save}>
        <input type="password" placeholder="New password (8+ characters)" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 8, boxSizing: 'border-box' }} />
        <button type="submit" style={{ background: 'var(--btn-bg)', color: 'var(--btn-fg)', border: 'none', padding: '10px 18px', borderRadius: 'var(--radius)', cursor: 'pointer' }}>Save password</button>
      </form>
      {message && <p role="status" style={{ marginTop: 12 }}>{message}</p>}
    </div>
  )
}
