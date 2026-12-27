'use client'
import { useState } from 'react'
import { createClient } from '../../lib/supabase'
import { WEDDINGS_ENABLED } from '@/lib/features'

type Notice = { kind: 'ok' | 'error' | 'info'; text: string; action?: { href: string; label: string } }

// Self sign-up creates COMMUNITY accounts only. The database assigns role = community to every
// self-registration (profiles trigger), so nothing in this form can create a couple or owner account.
export default function Signup() {
  const [name, setName] = useState('')
  const [craftName, setCraftName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  function friendly(msg: string): Notice {
    const m = msg.toLowerCase()
    if (m.includes('already registered') || m.includes('already been registered'))
      return { kind: 'info', text: 'There is already an account with this email.', action: { href: '/login', label: 'Sign in instead' } }
    if (m.includes('password')) return { kind: 'error', text: 'Please choose a stronger password (at least 8 characters).' }
    if (m.includes('invalid') && m.includes('email')) return { kind: 'error', text: 'That email address doesn’t look right. Please check it.' }
    if (m.includes('rate limit') || m.includes('too many')) return { kind: 'error', text: 'Too many attempts right now. Please wait a few minutes and try again.' }
    if (m.includes('signups not allowed') || m.includes('signup is disabled')) return { kind: 'error', text: 'New community accounts are paused right now. Please contact the church.' }
    return { kind: 'error', text: msg }
  }

  async function signUp(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setNotice(null)
    const cleanEmail = email.trim().toLowerCase()
    const cleanName = name.trim().replace(/\s+/g, ' ').slice(0, 80)
    const cleanCraft = craftName.trim().replace(/^@+/, '')
    if (cleanCraft && !/^[a-zA-Z0-9._-]{3,30}$/.test(cleanCraft)) { setNotice({ kind: 'error', text: 'Craft name must be 3–30 characters (letters, numbers, dot, underscore, or dash).' }); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) { setNotice({ kind: 'error', text: 'Please enter a valid email address.' }); return }
    if (password.length < 8) { setNotice({ kind: 'error', text: 'Your password needs at least 8 characters.' }); return }
    if (password !== confirm) { setNotice({ kind: 'error', text: 'The two passwords don’t match.' }); return }

    const supabase = createClient()
    if (!supabase) {
      // Demo mode: no accounts exist, so nothing is created and the visitor can explore the community directly.
      setNotice({
        kind: 'info',
        text: 'Demo mode: accounts aren’t connected on this copy of the app, so no account was created. You can still look around the community.',
        action: { href: '/community', label: 'Explore the community' },
      })
      return
    }
    setBusy(true)
    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: { data: { ...(cleanName ? { display_name: cleanName } : {}), ...(cleanCraft ? { craft_name: cleanCraft } : {}) }, emailRedirectTo: window.location.origin + '/auth/confirm' },
      })
      if (error) { setNotice(friendly(error.message)); return }
      // Supabase hides existing accounts: a repeat sign-up returns a user with no identities.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setNotice({ kind: 'info', text: 'There is already an account with this email.', action: { href: '/login', label: 'Sign in instead' } })
        return
      }
      if (data.session) {
        // Email confirmation is switched off: the member is signed in straight away.
        window.location.assign('/auth/continue')
        return
      }
      setDone(true)
      setNotice({ kind: 'ok', text: 'Almost there! We sent a confirmation link to ' + cleanEmail + '. Open it to finish creating your community account, then you’ll land in the community.' })
    } catch {
      setNotice({ kind: 'error', text: 'Something went wrong. Please check your connection and try again.' })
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
        <h1>Join the community</h1>
        <p className="lede">Create a free community account for guilds, Soul Care Sundays, events and classes.</p>
        {!done && (
          <form onSubmit={signUp} className="stack" noValidate>
            <label htmlFor="name" className="field-label">Your name <span className="note">(optional, shown in chat)</span></label>
            <input id="name" autoComplete="name" maxLength={80} placeholder="Your name" value={name} onChange={e => setName(e.target.value)} />
            <label htmlFor="craftName" className="field-label">Craft name / @handle <span className="note">(optional, 3–30 chars)</span></label>
            <input id="craftName" autoComplete="username" maxLength={30} placeholder="e.g. hearthkeeper" value={craftName} onChange={e => setCraftName(e.target.value)} />
            <label htmlFor="email" className="field-label">Email</label>
            <input id="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
            <label htmlFor="password" className="field-label">Password <span className="note">(8+ characters)</span></label>
            <input id="password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required />
            <label htmlFor="confirm" className="field-label">Confirm password</label>
            <input id="confirm" type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={e => setConfirm(e.target.value)} required />
            <button type="submit" disabled={busy} style={{ marginTop: 6 }}>{busy ? 'Creating your account…' : 'Create community account'}</button>
          </form>
        )}
        {notice && (
          <p className={'status status-' + notice.kind} role={notice.kind === 'error' ? 'alert' : 'status'}>
            {notice.text}
            {notice.action && <> <a href={notice.action.href}>{notice.action.label}</a> →</>}
          </p>
        )}
        <p className="note" style={{ marginTop: 28 }}>Already have an account? <a href="/login">Sign in</a>.</p>
        {WEDDINGS_ENABLED && <p className="note">
          Planning a wedding with us? Couple accounts are opened by the church after your deposit; this form can’t create one.
        </p>}
      </div>
    </>
  )
}
