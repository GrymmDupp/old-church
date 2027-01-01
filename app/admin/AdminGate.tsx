import type { AdminCheck, OfficeCheck } from '@/lib/data/admin'

export function AdminDenied({ check }: { check: AdminCheck | OfficeCheck }) {
  const signedOut = !check.ok && check.reason === 'signed_out'
  return (
    <main style={{ maxWidth: 600, margin: '60px auto', padding: 20, color: 'var(--fg)' }}>
      <h1>Office</h1>
      <p>{signedOut ? 'Please sign in to open the office.' : 'This account does not have access to this area.'}</p>
      {signedOut && <a href="/login" style={{ color: 'var(--accent)' }}>Go to sign in →</a>}
    </main>
  )
}

export function DemoBanner({ show }: { show: boolean }) {
  if (!show) return null
  return (
    <p style={{ background: 'var(--raised)', border: '1px solid var(--line)', padding: '8px 12px', borderRadius: 'var(--radius)', fontSize: 14 }}>
      Demo mode: Supabase isn’t configured, so this page uses local mock data (changes reset on restart).
    </p>
  )
}
