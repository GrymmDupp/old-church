import 'server-only'
import { createHash, randomBytes } from 'crypto'

export const CLAIM_COOKIE = 'btv_claim_next'

export function hashClaimToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

export function newClaimToken(): string {
  return randomBytes(32).toString('base64url')
}

export function claimPath(token: string): string {
  return '/beyond-the-veil/claim/' + encodeURIComponent(token)
}

export function isClaimPath(path: string): boolean {
  return path.startsWith('/beyond-the-veil/claim/') && !path.startsWith('//') && !path.includes('\\')
}
