import { lookupGuardianToken } from '@/lib/data/teen-seekers'
import GuardianConfirmClient from './GuardianConfirmClient'

export const dynamic = 'force-dynamic'

export default async function GuardianConfirmPage({
  searchParams,
}: {
  searchParams?: { token?: string }
}) {
  const token = typeof searchParams?.token === 'string' ? searchParams.token.trim() : ''
  const info = token ? await lookupGuardianToken(token) : { found: false }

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
          maxWidth: 560,
          width: '100%',
          background: '#221c27',
          border: '1px solid #b8725666',
          borderRadius: 16,
          padding: '32px 28px',
        }}
      >
        <p style={{ margin: '0 0 8px', fontSize: 13, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#d4a496' }}>
          The Old Church with the Purple Door · Parent &amp; Guardian Confirmation
        </p>
        <h1
          style={{
            margin: '0 0 12px',
            fontFamily: "'Almendra Display', Georgia, serif",
            fontSize: 32,
            fontWeight: 400,
          }}
        >
          Confirm a Teen Seekers Account
        </h1>
        {!info.found ? (
          <p style={{ fontSize: 16, lineHeight: 1.6, color: '#d6c8ce' }}>
            We could not find a matching confirmation link. Please ask the church steward or your teen for a fresh link.
          </p>
        ) : (
          <>
            <p style={{ fontSize: 16, lineHeight: 1.6, margin: '0 0 14px' }}>
              <strong>{info.teenName}</strong> asked to join the Purple Door community and listed your email as their parent or guardian. Here is how we keep teens safe here:
            </p>
            <ul style={{ margin: '0 0 20px', paddingLeft: 20, fontSize: 15, lineHeight: 1.6, color: '#e5d8dc' }}>
              <li>Private messages between teens and adults are blocked. Only you (as their confirmed guardian) can message them privately.</li>
              <li>Teen Seekers (ages 14–17) has its own private, moderated space visible only to teen members, their confirmed guardians, and church stewards.</li>
              <li>Teens get a gentle reminder if they start typing a phone number, address, email, or school name.</li>
              <li>If you have an adult account with the same email address, you will automatically be able to view Teen Seekers and message your teen.</li>
            </ul>
            <GuardianConfirmClient
              token={token}
              teenName={info.teenName ?? 'your teen'}
              alreadyConfirmed={Boolean(info.alreadyConfirmed)}
            />
          </>
        )}
      </div>
    </main>
  )
}
