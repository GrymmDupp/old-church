import { redirect } from 'next/navigation'
import { getMinorProfileStatus } from '@/lib/data/teen-seekers'
import SignOut from '@/components/SignOut'

export const dynamic = 'force-dynamic'

export default async function WaitingForGuardianPage() {
  const status = await getMinorProfileStatus()
  if (!status) redirect('/login')
  if (!status.isMinor || status.guardianStatus === 'confirmed') {
    redirect('/community')
  }

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 16px',
        background: '#17131a',
        color: '#f2e8eb',
        fontFamily: "'Newsreader', Georgia, serif",
      }}
    >
      <div
        style={{
          maxWidth: 540,
          width: '100%',
          background: '#221c27',
          border: '1px solid #b8725666',
          borderRadius: 16,
          padding: '32px 28px',
          boxShadow: '0 14px 40px rgba(0,0,0,0.35)',
        }}
      >
        <p style={{ margin: '0 0 8px', fontSize: 13, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#d4a496' }}>
          The Old Church with the Purple Door
        </p>
        <h1
          style={{
            margin: '0 0 12px',
            fontFamily: "'Almendra Display', Georgia, serif",
            fontSize: 32,
            fontWeight: 400,
            color: '#f2e8eb',
          }}
        >
          Waiting for your grown-up
        </h1>
        <p style={{ margin: '0 0 14px', fontSize: 17, lineHeight: 1.6 }}>
          We are so glad you signed up! Because you are under 18, your account stays paused until your parent or guardian confirms it.
        </p>
        {status.guardianEmail ? (
          <p
            style={{
              margin: '0 0 16px',
              padding: '12px 14px',
              borderRadius: 10,
              background: '#1b1620',
              border: '1px solid #d4a49644',
              fontSize: 15,
              lineHeight: 1.5,
            }}
          >
            <strong>Parent or guardian email on file:</strong> {status.guardianEmail}
          </p>
        ) : null}
        <p style={{ margin: '0 0 20px', fontSize: 15, lineHeight: 1.6, color: '#d6c8ce' }}>
          A church steward or admin can send your grown-up the confirmation link or confirm with them directly. Once they confirm, refresh this page and the Purple Door will open right up for you — including the Teen Seekers space.
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <a
            href="/waiting-for-guardian"
            style={{
              display: 'inline-block',
              padding: '10px 18px',
              borderRadius: 10,
              background: '#b87256',
              color: '#fff',
              textDecoration: 'none',
              fontSize: 15,
              fontWeight: 600,
            }}
          >
            Check again
          </a>
          <SignOut />
        </div>
      </div>
    </main>
  )
}
