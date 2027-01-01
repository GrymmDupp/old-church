'use client'
import { useEffect, useState, useCallback } from 'react'
import {
  verifyLockSecret,
  readDeviceLock,
  markUnlockedNow,
  clearUnlockedSession,
  isSessionUnlocked,
  LOCK_ATTEMPTS_KEY,
  type StoredLockMaterial,
} from '@/lib/community/lock-crypto'

interface ServerLockProps {
  lockEnabled: boolean
  lockKind: 'pin' | 'passphrase' | null
  lockSalt: string | null
  lockHash: string | null
  lockIterations: number | null
  lockScope: 'book_of_shadows_and_sanctuary' | 'whole_community_app'
  lockAfterMinutes: 0 | 1 | 5 | 15 | 30
}

export default function BosLockGate({
  serverLock,
  area = 'book_of_shadows',
  showLockButton = true,
  children,
}: {
  serverLock: ServerLockProps
  area?: 'book_of_shadows' | 'community_app'
  showLockButton?: boolean
  children: React.ReactNode
}) {
  const [activeLock, setActiveLock] = useState<StoredLockMaterial | null>(null)
  const [locked, setLocked] = useState(false)
  const [secret, setSecret] = useState('')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')
  const [cooldownUntil, setCooldownUntil] = useState(0)
  const [nowMs, setNowMs] = useState(0)

  const resolveLock = useCallback((): StoredLockMaterial | null => {
    if (serverLock.lockEnabled && serverLock.lockSalt && serverLock.lockHash && serverLock.lockKind && serverLock.lockIterations) {
      return {
        lockEnabled: true,
        lockKind: serverLock.lockKind,
        lockSalt: serverLock.lockSalt,
        lockHash: serverLock.lockHash,
        lockIterations: serverLock.lockIterations,
        lockScope: serverLock.lockScope,
        lockAfterMinutes: serverLock.lockAfterMinutes,
      }
    }
    return readDeviceLock()
  }, [serverLock])

  useEffect(() => {
    const mat = resolveLock()
    if (!mat) {
      setActiveLock(null)
      setLocked(false)
      return
    }
    const appliesHere =
      area === 'book_of_shadows' || mat.lockScope === 'whole_community_app'
    if (!appliesHere) {
      setActiveLock(mat)
      setLocked(false)
      return
    }
    setActiveLock(mat)
    setLocked(!isSessionUnlocked(mat.lockAfterMinutes))
  }, [resolveLock, area])

  // Auto-lock timer on inactivity
  useEffect(() => {
    if (!activeLock || locked || activeLock.lockAfterMinutes === 0) return
    const ms = activeLock.lockAfterMinutes * 60 * 1000
    let timer = window.setTimeout(() => {
      clearUnlockedSession()
      setLocked(true)
    }, ms)
    const bump = () => {
      markUnlockedNow()
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        clearUnlockedSession()
        setLocked(true)
      }, ms)
    }
    window.addEventListener('pointerdown', bump, { passive: true })
    window.addEventListener('keydown', bump, { passive: true })
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointerdown', bump)
      window.removeEventListener('keydown', bump)
    }
  }, [activeLock, locked])

  // Cooldown ticker
  useEffect(() => {
    if (cooldownUntil <= Date.now()) return
    const id = window.setInterval(() => setNowMs(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [cooldownUntil])

  function lockNow() {
    clearUnlockedSession()
    setSecret('')
    setError('')
    setLocked(true)
  }

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault()
    if (!activeLock || checking) return
    const now = Date.now()
    if (cooldownUntil > now) return
    setChecking(true)
    setError('')
    try {
      const ok = await verifyLockSecret(secret, activeLock.lockSalt, activeLock.lockHash, activeLock.lockIterations)
      if (ok) {
        try { sessionStorage.removeItem(LOCK_ATTEMPTS_KEY) } catch {}
        markUnlockedNow()
        setSecret('')
        setLocked(false)
      } else {
        let fails = 1
        try {
          fails = Number(sessionStorage.getItem(LOCK_ATTEMPTS_KEY) || '0') + 1
          sessionStorage.setItem(LOCK_ATTEMPTS_KEY, String(fails))
        } catch {}
        if (fails >= 5) {
          const waitSec = Math.min(900, 30 * Math.pow(2, fails - 5))
          setCooldownUntil(Date.now() + waitSec * 1000)
          setNowMs(Date.now())
          setError('Too many wrong attempts. Please wait ' + waitSec + ' seconds.')
        } else {
          setError('Incorrect ' + (activeLock.lockKind === 'pin' ? 'PIN' : 'passphrase') + '. Try again.')
        }
      }
    } finally {
      setChecking(false)
    }
  }

  const remainingSec = Math.max(0, Math.ceil((cooldownUntil - (nowMs || Date.now())) / 1000))

  if (locked && activeLock) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Unlock Book of Shadows"
        style={{
          margin: '2rem auto',
          maxWidth: 420,
          padding: 24,
          borderRadius: 12,
          border: '1px solid var(--line)',
          background: 'var(--surface)',
        }}
      >
        <h2 style={{ marginTop: 0 }}>
          {area === 'book_of_shadows' ? 'Book of Shadows is locked' : 'Community app is locked'}
        </h2>
        <p style={{ color: 'var(--muted)', fontSize: 14 }}>
          Enter your {activeLock.lockKind === 'pin' ? 'PIN' : 'passphrase'} to continue.
        </p>
        <form onSubmit={handleUnlock} style={{ display: 'grid', gap: 10 }}>
          <input
            type="password"
            inputMode={activeLock.lockKind === 'pin' ? 'numeric' : 'text'}
            autoFocus
            value={secret}
            onChange={e => setSecret(e.target.value)}
            placeholder={activeLock.lockKind === 'pin' ? 'Enter PIN' : 'Enter passphrase'}
            disabled={checking || remainingSec > 0}
            style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: 6,
              border: '1px solid var(--line)',
              background: 'var(--raised)',
              color: 'var(--fg)',
              fontSize: 16,
            }}
          />
          {error && <p style={{ color: 'var(--danger)', fontSize: 14, margin: 0 }}>{error}</p>}
          <button
            type="submit"
            disabled={checking || !secret || remainingSec > 0}
            style={{
              padding: '10px 16px',
              borderRadius: 6,
              border: 'none',
              background: 'var(--btn-bg)',
              color: 'var(--btn-fg)',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {checking ? 'Checking…' : remainingSec > 0 ? 'Wait ' + remainingSec + 's' : 'Unlock'}
          </button>
        </form>
        <p style={{ color: 'var(--muted)', fontSize: 12, marginTop: 14, marginBottom: 0 }}>
          Forgot your {activeLock.lockKind === 'pin' ? 'PIN' : 'passphrase'}? Sign out and sign back in with your account password to clear the lock.
        </p>
      </div>
    )
  }

  return (
    <>
      {showLockButton && activeLock && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
          <button
            type="button"
            onClick={lockNow}
            style={{
              padding: '6px 12px',
              borderRadius: 6,
              border: '1px solid var(--line)',
              background: 'var(--raised)',
              color: 'var(--fg)',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            Lock Book of Shadows
          </button>
        </div>
      )}
      {children}
    </>
  )
}
