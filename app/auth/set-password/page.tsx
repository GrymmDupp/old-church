'use client'
import { useState } from 'react'
import { createClient } from '../../../lib/supabase'

export default function SetPassword() {
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const supabase = createClient()
    if (!supabase) return setMessage('Accounts are not connected yet (demo mode).')
    const { error } = await supabase.auth.updateUser({ password })
    if (error) setMessage(error.message)
    else window.location.assign('/auth/continue')
  }

  return (
    <div style={{ maxWidth: 360, margin: '80px auto', fontFamily: 'Georgia, serif', color: '#2c1810', padding: '0 16px' }}>
      <h1 style={{ color: '#4a1942' }}>Choose a password</h1>
      <form onSubmit={save}>
        <input type="password" placeholder="New password (8+ characters)" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 8, boxSizing: 'border-box' }} />
        <button type="submit" style={{ background: '#4a1942', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 6, cursor: 'pointer' }}>Save password</button>
      </form>
      {message && <p role="status" style={{ marginTop: 12 }}>{message}</p>}
    </div>
  )
}
