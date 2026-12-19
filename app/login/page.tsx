'use client'
import { useState } from 'react'
import { createClient } from '../../lib/supabase'
import { WEDDINGS_ENABLED } from '@/lib/features'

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
    <>
      <section className="hero" aria-hidden="true">
        <img src="/brand/logo-light.png" alt="" width={420} height={352} />
      </section>
      <div className="panel">
        <h1>Sign in</h1>
        <p className="lede">Welcome back to The Old Church.</p>
        <form onSubmit={signIn} className="stack">
          <label className="sr-only" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
          <label className="sr-only" htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required />
          <button type="submit">Sign In</button>
        </form>
        {message && <p className="status" role="status">{message}</p>}
        <p className="note" style={{ marginTop: 28 }}>
          New to the community? <a href="/signup">Create a community account</a>.
        </p>
        {WEDDINGS_ENABLED && <p className="note">
          Wedding couples don’t sign up here: your account is created by the church once your deposit is secured, and you’ll get an email invitation.
        </p>}
      </div>
    </>
  )
}
