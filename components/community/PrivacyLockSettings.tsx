'use client'
import { useEffect, useState } from 'react'
import {
  DEFAULT_PBKDF2_ITERATIONS,
  deriveLockHashBase64,
  generateSaltBase64,
  readDeviceLock,
  saveDeviceLock,
  markUnlockedNow,
  clearUnlockedSession,
} from '@/lib/community/lock-crypto'

interface Props {
  initialEnabled: boolean
  initialKind: 'pin' | 'passphrase' | null
  initialScope: 'book_of_shadows_and_sanctuary' | 'whole_community_app'
  initialAfterMinutes: 0 | 1 | 5 | 15 | 30
}

export default function PrivacyLockSettings({
  initialEnabled,
  initialKind,
  initialScope,
  initialAfterMinutes,
}: Props) {
  const [enabled, setEnabled] = useState(initialEnabled)
  const [kind, setKind] = useState<'pin' | 'passphrase'>(initialKind ?? 'pin')
  const [scope, setScope] = useState<'book_of_shadows_and_sanctuary' | 'whole_community_app'>(initialScope)
  const [afterMinutes, setAfterMinutes] = useState<0 | 1 | 5 | 15 | 30>(initialAfterMinutes)
  const [syncAcrossDevices, setSyncAcrossDevices] = useState(true)
  const [secret, setSecret] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!initialEnabled) {
      const local = readDeviceLock()
      if (local?.lockEnabled) {
        setEnabled(true)
        setKind(local.lockKind)
        setScope(local.lockScope)
        setAfterMinutes(local.lockAfterMinutes)
        setSyncAcrossDevices(false)
      }
    }
  }, [initialEnabled])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    setMsg('')

    if (kind === 'pin' && !/^[0-9]{4,8}$/.test(secret)) {
      setErr('PIN must be 4 to 8 digits (numbers only).')
      return
    }
    if (kind === 'passphrase' && (secret.length < 6 || secret.length > 64)) {
      setErr('Passphrase must be 6 to 64 characters.')
      return
    }
    if (secret !== confirm) {
      setErr('Entries do not match.')
      return
    }

    setBusy(true)
    try {
      const salt = generateSaltBase64()
      const hash = await deriveLockHashBase64(secret, salt, DEFAULT_PBKDF2_ITERATIONS)

      if (syncAcrossDevices) {
        const res = await fetch('/api/community/privacy/lock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lockKind: kind,
            lockSalt: salt,
            lockHash: hash,
            lockIterations: DEFAULT_PBKDF2_ITERATIONS,
            lockScope: scope,
            lockAfterMinutes: afterMinutes,
          }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.ok) {
          setErr(data.message || 'Could not save app lock.')
          return
        }
        saveDeviceLock(null)
      } else {
        saveDeviceLock({
          lockEnabled: true,
          lockKind: kind,
          lockSalt: salt,
          lockHash: hash,
          lockIterations: DEFAULT_PBKDF2_ITERATIONS,
          lockScope: scope,
          lockAfterMinutes: afterMinutes,
          deviceOnly: true,
        })
      }

      markUnlockedNow()
      setEnabled(true)
      setSecret('')
      setConfirm('')
      setMsg('App lock saved. Your ' + (kind === 'pin' ? 'PIN' : 'passphrase') + ' was hashed on this device — the plaintext was never sent to the server.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRemove() {
    setBusy(true)
    setErr('')
    setMsg('')
    try {
      saveDeviceLock(null)
      clearUnlockedSession()
      await fetch('/api/community/privacy/lock', { method: 'DELETE' })
      setEnabled(false)
      setMsg('App lock removed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      style={{
        padding: 18,
        borderRadius: 10,
        border: '1px solid var(--line)',
        background: 'var(--surface)',
        marginTop: 16,
      }}
    >
      <h2 style={{ marginTop: 0 }}>App PIN / Passphrase Lock</h2>
      <p style={{ color: 'var(--muted)', fontSize: 14 }}>
        Add an optional lock screen so someone borrowing your phone cannot open your Book of Shadows.
        Your PIN or passphrase is hashed locally with PBKDF2-SHA-256 (310,000 iterations); the plaintext never leaves your device.
      </p>
      <p style={{ color: 'var(--muted)', fontSize: 13 }}>
        <strong>Honest limits:</strong> this is a privacy screen, not disk encryption. There is no PIN recovery — if you forget it, sign out and sign back in with your account password.
      </p>

      {enabled && (
        <div style={{ padding: '10px 12px', borderRadius: 6, background: 'var(--raised)', marginBottom: 12, fontSize: 14 }}>
          <strong>Lock active:</strong> {kind === 'pin' ? 'PIN' : 'Passphrase'} · Scope: {scope === 'whole_community_app' ? 'Whole community app' : 'Book of Shadows & Sanctuary'} · Auto-lock: {afterMinutes === 0 ? 'Immediately on leaving' : afterMinutes + ' min'}
          <div style={{ marginTop: 8 }}>
            <button
              type="button"
              onClick={handleRemove}
              disabled={busy}
              style={{
                padding: '6px 12px',
                borderRadius: 6,
                border: '1px solid var(--line)',
                background: 'transparent',
                color: 'var(--danger)',
                cursor: 'pointer',
                fontSize: 13,
              }}
            >
              Remove lock
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSave} style={{ display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <label style={{ fontSize: 14 }}>
            <input type="radio" name="lockKind" checked={kind === 'pin'} onChange={() => setKind('pin')} /> 4–8 digit PIN
          </label>
          <label style={{ fontSize: 14 }}>
            <input type="radio" name="lockKind" checked={kind === 'passphrase'} onChange={() => setKind('passphrase')} /> Passphrase (6–64 chars)
          </label>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
          <label style={{ fontSize: 14 }}>
            Protected area
            <select
              value={scope}
              onChange={e => setScope(e.target.value as 'book_of_shadows_and_sanctuary' | 'whole_community_app')}
              style={{ width: '100%', padding: '8px 10px', marginTop: 4, borderRadius: 6, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--fg)' }}
            >
              <option value="book_of_shadows_and_sanctuary">Book of Shadows &amp; Sanctuary (recommended)</option>
              <option value="whole_community_app">Whole community app</option>
            </select>
          </label>
          <label style={{ fontSize: 14 }}>
            Auto-lock timeout
            <select
              value={afterMinutes}
              onChange={e => setAfterMinutes(Number(e.target.value) as 0 | 1 | 5 | 15 | 30)}
              style={{ width: '100%', padding: '8px 10px', marginTop: 4, borderRadius: 6, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--fg)' }}
            >
              <option value={0}>Immediately on leaving</option>
              <option value={1}>After 1 minute</option>
              <option value={5}>After 5 minutes</option>
              <option value={15}>After 15 minutes</option>
              <option value={30}>After 30 minutes</option>
            </select>
          </label>
        </div>

        <label style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          <input type="checkbox" checked={syncAcrossDevices} onChange={e => setSyncAcrossDevices(e.target.checked)} />
          Use on all my devices (stores salted PBKDF2 hash in your private privacy settings; uncheck for this device only)
        </label>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
          <input
            type="password"
            inputMode={kind === 'pin' ? 'numeric' : 'text'}
            value={secret}
            onChange={e => setSecret(e.target.value)}
            placeholder={kind === 'pin' ? 'New 4–8 digit PIN' : 'New passphrase (6+ chars)'}
            style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--fg)' }}
          />
          <input
            type="password"
            inputMode={kind === 'pin' ? 'numeric' : 'text'}
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
            placeholder={kind === 'pin' ? 'Confirm PIN' : 'Confirm passphrase'}
            style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--raised)', color: 'var(--fg)' }}
          />
        </div>

        {err && <p style={{ color: 'var(--danger)', fontSize: 14, margin: 0 }}>{err}</p>}
        {msg && <p style={{ color: 'var(--accent)', fontSize: 14, margin: 0 }}>{msg}</p>}

        <div>
          <button
            type="submit"
            disabled={busy || !secret}
            style={{
              padding: '9px 16px',
              borderRadius: 6,
              border: 'none',
              background: 'var(--btn-bg)',
              color: 'var(--btn-fg)',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {busy ? 'Hashing & saving…' : enabled ? 'Update app lock' : 'Enable app lock'}
          </button>
        </div>
      </form>
    </section>
  )
}
