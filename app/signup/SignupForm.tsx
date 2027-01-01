'use client'
import { useState } from 'react'
import { WEDDINGS_ENABLED } from '@/lib/features'
import { computeAgeFromBirthDate, createCommunityAccount, type SignupNotice } from '@/lib/auth/community-signup'

// The plain signup form. Self sign-up creates COMMUNITY accounts only.
// The database assigns role = community to every self-registration (profiles trigger),
// validates birth_date, blocks under-14 self-signup, and holds 14-17 accounts until guardian confirmation.
export default function SignupForm() {
  const [name, setName] = useState('')
  const [craftName, setCraftName] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [guardianEmail, setGuardianEmail] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [notice, setNotice] = useState<SignupNotice | null>(null)

  const age = computeAgeFromBirthDate(birthDate)
  const isUnder14 = age !== null && age < 14
  const isTeen = age !== null && age >= 14 && age < 18

  async function signUp(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setNotice(null)
    setBusy(true)
    try {
      const out = await createCommunityAccount({ name, craftName, birthDate, guardianEmail, email, password, confirm })
      if (out.redirectTo) {
        window.location.assign(out.redirectTo)
        return
      }
      setDone(out.done)
      setNotice(out.notice)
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
        <p className="lede">Create your free account to join our guilds, Soul Care Sundays, events, and classes.</p>
        {!done && (
          <form onSubmit={signUp} className="stack" noValidate>
            <label htmlFor="name" className="field-label">Your name <span className="note">(optional; other members will see this name in chat)</span></label>
            <input id="name" autoComplete="name" maxLength={80} placeholder="Your name" value={name} onChange={e => setName(e.target.value)} />
            <label htmlFor="craftName" className="field-label">Craft name / @handle <span className="note">(optional; use 3 to 30 characters)</span></label>
            <input id="craftName" autoComplete="username" maxLength={30} placeholder="e.g. hearthkeeper" value={craftName} onChange={e => setCraftName(e.target.value)} />
            <label htmlFor="birthDate" className="field-label">Date of birth <span className="note">(required so we can keep youth spaces safe; never shown publicly)</span></label>
            <input id="birthDate" type="date" autoComplete="bday" value={birthDate} onChange={e => setBirthDate(e.target.value)} required />
            {isUnder14 && (
              <p className="status status-info" role="status">
                Members under 14 cannot create an account on their own. Please ask a parent or guardian to create an adult account and guide your Witchling Guild journey together.
              </p>
            )}
            {isTeen && (
              <>
                <label htmlFor="guardianEmail" className="field-label">Parent or guardian email <span className="note">(required for ages 14–17; your account opens once they confirm)</span></label>
                <input id="guardianEmail" type="email" placeholder="parent@example.com" value={guardianEmail} onChange={e => setGuardianEmail(e.target.value)} required />
              </>
            )}
            <label htmlFor="email" className="field-label">Email</label>
            <input id="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
            <label htmlFor="password" className="field-label">Password <span className="note">(8+ characters)</span></label>
            <input id="password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required />
            <label htmlFor="confirm" className="field-label">Confirm password</label>
            <input id="confirm" type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={e => setConfirm(e.target.value)} required />
            <button type="submit" disabled={busy || isUnder14} style={{ marginTop: 6 }}>{busy ? 'Creating your account…' : 'Create community account'}</button>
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
