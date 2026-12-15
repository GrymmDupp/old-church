'use client'
import { useState } from 'react'
import { createClient } from '../../lib/supabase'
import { WEDDINGS_ENABLED } from '@/lib/features'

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
    <>
      <section className="hero" aria-hidden="true">
        <img src="/brand/logo-light.png" alt="" width={420} height={352} />
      </section>
      <div className="panel">
        <h1>Join the community</h1>
        <p className="lede">Guilds, Soul Care Sundays, events and classes.</p>
        <form onSubmit={signUp} className="stack">
          <label className="sr-only" htmlFor="name">Your name</label>
          <input id="name" placeholder="Your name" value={name} onChange={e => setName(e.target.value)} />
          <label className="sr-only" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
          <label className="sr-only" htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="new-password" placeholder="Password (8+ characters)" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required />
          <button type="submit">Create community account</button>
        </form>
        {message && <p className="status" role="status">{message}</p>}
        <p className="note" style={{ marginTop: 28 }}>Already have an account? <a href="/login">Sign in</a>.</p>
        {WEDDINGS_ENABLED && <p className="note">
          Planning a wedding with us? Couple accounts are opened by the church after your deposit; this form can’t create one.
        </p>}
      </div>
    </>
  )
}
