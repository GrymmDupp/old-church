'use client'
import { useEffect, useState } from 'react'
import { createClient } from '../../lib/supabase'
import { WEDDINGS_ENABLED } from '@/lib/features'

// One sign-in for everyone. After sign-in, /auth/continue sends each role to its own home:
// admin -> /admin, couple -> /dashboard, community -> /community.
export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    if (q.get('error') === 'confirm') setMessage('This confirmation link has expired or has already been used. Please sign in, or create an account again to receive a new link.')
  }, [])

  async function signIn(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    const supabase = createClient()
    if (!supabase) {
      setMessage('Signing in isn’t available right now. Please try again in a little while.')
      return
    }
    setBusy(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
      if (error) {
        const m = error.message.toLowerCase()
        setMessage(m.includes('invalid login') ? 'That email and password don’t match. Please try again.'
          : m.includes('not confirmed') ? 'Please confirm your email first. Check your inbox for the confirmation link.'
          : m.includes('rate limit') ? 'Too many attempts. Please wait a few minutes and try again.'
          : error.message)
      } else {
        const next = new URLSearchParams(window.location.search).get('next') || ''
        const safe = next.startsWith('/') && !next.startsWith('//') && !next.includes('\\')
        window.location.assign(safe ? '/auth/continue?next=' + encodeURIComponent(next) : '/auth/continue')
      }
    } catch {
      setMessage('Something went wrong. Please check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="hero" aria-hidden="true">
        <img src="/brand/logo-light.png" alt="" width={420} height={352} />
      </section>
      <div className="panel">
        <h1>Sign in</h1>
        <p className="lede">Welcome back to The Old Church. We’re so glad you’ve returned.</p>
        <form onSubmit={signIn} className="stack">
          <label className="sr-only" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
          <label className="sr-only" htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required />
          <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign In'}</button>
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
