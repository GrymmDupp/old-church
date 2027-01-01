// Client-side WebCrypto PBKDF2-SHA-256 helper for App PIN / Passphrase Lock.
// Plaintext PINs/passphrases NEVER leave the browser.

export const DEFAULT_PBKDF2_ITERATIONS = 310000
export const DEVICE_LOCK_KEY = 'pd_device_lock_v1'
export const UNLOCK_SESSION_KEY = 'pd_lock_unlocked_at_v1'
export const LOCK_ATTEMPTS_KEY = 'pd_lock_attempts_v1'

export interface StoredLockMaterial {
  lockEnabled: boolean
  lockKind: 'pin' | 'passphrase'
  lockSalt: string
  lockHash: string
  lockIterations: number
  lockScope: 'book_of_shadows_and_sanctuary' | 'whole_community_app'
  lockAfterMinutes: 0 | 1 | 5 | 15 | 30
  deviceOnly?: boolean
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64)
  const buf = new ArrayBuffer(bin.length)
  const out = new Uint8Array(buf)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export function generateSaltBase64(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return bytesToBase64(bytes)
}

export async function deriveLockHashBase64(
  secret: string,
  saltBase64: string,
  iterations = DEFAULT_PBKDF2_ITERATIONS
): Promise<string> {
  const enc = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  )
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: base64ToBytes(saltBase64),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  )
  return bytesToBase64(new Uint8Array(bits))
}

export async function verifyLockSecret(
  secret: string,
  saltBase64: string,
  expectedHashBase64: string,
  iterations: number
): Promise<boolean> {
  const derived = await deriveLockHashBase64(secret, saltBase64, iterations)
  if (derived.length !== expectedHashBase64.length) return false
  let diff = 0
  for (let i = 0; i < derived.length; i++) {
    diff |= derived.charCodeAt(i) ^ expectedHashBase64.charCodeAt(i)
  }
  return diff === 0
}

export function readDeviceLock(): StoredLockMaterial | null {
  try {
    const raw = localStorage.getItem(DEVICE_LOCK_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredLockMaterial
    if (!parsed?.lockEnabled || !parsed.lockSalt || !parsed.lockHash) return null
    return parsed
  } catch {
    return null
  }
}

export function saveDeviceLock(mat: StoredLockMaterial | null) {
  try {
    if (!mat) localStorage.removeItem(DEVICE_LOCK_KEY)
    else localStorage.setItem(DEVICE_LOCK_KEY, JSON.stringify(mat))
  } catch {
    // ignore storage errors
  }
}

export function markUnlockedNow() {
  try {
    sessionStorage.setItem(UNLOCK_SESSION_KEY, String(Date.now()))
  } catch {
    // ignore
  }
}

export function clearUnlockedSession() {
  try {
    sessionStorage.removeItem(UNLOCK_SESSION_KEY)
  } catch {
    // ignore
  }
}

export function isSessionUnlocked(lockAfterMinutes: number): boolean {
  try {
    const raw = sessionStorage.getItem(UNLOCK_SESSION_KEY)
    if (!raw) return false
    const ts = Number(raw)
    if (!Number.isFinite(ts)) return false
    if (lockAfterMinutes === 0) return false
    return Date.now() - ts < lockAfterMinutes * 60 * 1000
  } catch {
    return false
  }
}
