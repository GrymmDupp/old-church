'use client'
import { useState } from 'react'
import { createClient } from '../../lib/supabase'

// One sign-in for everyone. After sign-in, /auth/continue sends each role to its own home:
// admin -> /admin, couple -> /dashboard, community -> /community.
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
    if (error) setMessage(error.message)
    else window.location.assign('/auth/continue')
  }

  return (
    <div style={{ maxWidth: 360, margin: '80px auto', fontFamily: 'Georgia, serif', color: '#2c1810', padding: '0 16px' }}>
      <h1 style={{ color: '#4a1942' }}>Sign in</h1>
      <form onSubmit={signIn}>
        <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 8, boxSizing: 'border-box' }} />
        <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 8, boxSizing: 'border-box' }} />
        <button type="submit" style={{ background: '#4a1942', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 6, cursor: 'pointer' }}>Sign In</button>
      </form>
      {message && <p style={{ marginTop: 12 }} role="status">{message}</p>}
      <p style={{ fontSize: 14, marginTop: 24 }}>
        New to the community? <a href="/signup" style={{ color: '#4a1942' }}>Create a community account</a>.
      </p>
      <p style={{ fontSize: 13, color: '#666' }}>
        Wedding couples don’t sign up here: your account is created by the venue once your deposit is secured, and you’ll get an email invitation.
      </p>
    </div>
  )
}
