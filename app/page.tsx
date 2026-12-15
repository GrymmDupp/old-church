import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { roleHome } from '@/lib/auth/access'
import { WEDDINGS_ENABLED } from '@/lib/features'

export const dynamic = 'force-dynamic'

// Simple branded entry. This app does not market the venue (the public site does that):
// signed-in people go straight to their own home; everyone else gets sign-in.
export default async function Home() {
  const session = await getSession().catch(() => null)
  if (session) redirect(roleHome(session.role))
  return (
    <>
      <section className="hero" aria-label="The Old Church with the Purple Door">
        <img src="/brand/logo-light.png" alt="The Old Church with the Purple Door" width={420} height={352} />
      </section>
      <div className="panel center">
        <h1>Thanks for knocking</h1>
        <p className="lede">Sign in to your account at The Old Church.</p>
        <p><a className="btn" href="/login">Sign in</a></p>
        <p className="note" style={{ marginTop: 28 }}>New to the community? <a href="/signup">Create a community account</a>.</p>
        {WEDDINGS_ENABLED && <p className="note">Wedding couples receive an email invitation from the church once the deposit is secured.</p>}
      </div>
    </>
  )
}
