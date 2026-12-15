'use client'
import { useState } from 'react'
import { createClient } from '../../lib/supabase'

// Self sign-up creates COMMUNITY accounts only. The database assigns role = community to every
// self-registration (profiles trigger), so nothing in this form can create a couple account.
export default function Signup() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  async function signUp(e: React.FormEvent) {
    e.preventDefault()
    const supabase = createClient()
    if (!supabase) {
      setMessage('Accounts are not connected yet (demo mode).')
      return
    }
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: name }, emailRedirectTo: window.location.origin + '/auth/confirm' },
    })
    setMessage(error ? error.message : 'Check your email to confirm your account.')
  }

  return (
    <div style={{ maxWidth: 360, margin: '80px auto', fontFamily: 'Georgia, serif', color: '#2c1810', padding: '0 16px' }}>
      <h1 style={{ color: '#4a1942' }}>Join the community</h1>
      <p style={{ fontSize: 14 }}>Community accounts give you our guilds, Soul Care Sundays, events and classes.</p>
      <form onSubmit={signUp}>
        <input placeholder="Your name" value={name} onChange={e => setName(e.target.value)} style={{ width: '100%', padding: 10, marginBottom: 8, boxSizing: 'border-box' }} />
        <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 8, boxSizing: 'border-box' }} />
        <input type="password" placeholder="Password (8+ characters)" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 8, boxSizing: 'border-box' }} />
        <button type="submit" style={{ background: '#4a1942', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 6, cursor: 'pointer' }}>Create community account</button>
      </form>
      {message && <p style={{ marginTop: 12 }} role="status">{message}</p>}
      <p style={{ fontSize: 14, marginTop: 24 }}>Already have an account? <a href="/login" style={{ color: '#4a1942' }}>Sign in</a>.</p>
      <p style={{ fontSize: 13, color: '#666' }}>
        Planning a wedding with us? Couple accounts are opened by the venue after your deposit; this form can’t create one.
      </p>
    </div>
  )
}
