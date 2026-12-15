'use client'
import { useState } from 'react'
import { createClient } from '../../lib/supabase'

// Sign-in only. There is no public sign-up: couple accounts are created by invite
// after the deposit is secured.
export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  async function signIn(e: React.FormEvent) {
    e.preventDefault()
    const supabase = createClient()
    if (!supabase) {
      setMessage('Accounts are not connected yet (demo mode).')
      return
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setMessage(error ? error.message : 'Signed in')
  }

  return (
    <div style={{ maxWidth: 360, margin: '80px auto', fontFamily: 'Georgia, serif', color: '#2c1810' }}>
      <h1 style={{ color: '#4a1942' }}>Account</h1>
      <form onSubmit={signIn}>
        <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 8 }} />
        <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 8 }} />
        <button type="submit" style={{ background: '#4a1942', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 6 }}>Sign In</button>
      </form>
      {message && <p style={{ marginTop: 12 }}>{message}</p>}
      <p style={{ fontSize: 13, color: '#666', marginTop: 24 }}>
        Couple accounts are opened by invitation once the deposit is secured.
      </p>
    </div>
  )
}
