import type { AdminCheck } from '@/lib/data/admin'

export function AdminDenied({ check }: { check: AdminCheck }) {
  const signedOut = !check.ok && check.reason === 'signed_out'
  return (
    <main style={{ fontFamily: 'Georgia, serif', maxWidth: 600, margin: '60px auto', padding: 20, color: '#2c1810' }}>
      <h1 style={{ color: '#4a1942' }}>Owner area</h1>
      <p>{signedOut ? 'Please sign in with the owner account.' : 'This account does not have owner access.'}</p>
      {signedOut && <a href="/login" style={{ color: '#4a1942' }}>Go to sign in →</a>}
    </main>
  )
}

export function DemoBanner({ show }: { show: boolean }) {
  if (!show) return null
  return (
    <p style={{ background: '#f0e6d3', border: '1px solid #e0d2b8', padding: '8px 12px', borderRadius: 6, fontSize: 14 }}>
      Demo mode: Supabase isn’t configured, so this page uses local mock data (changes reset on restart).
    </p>
  )
}
