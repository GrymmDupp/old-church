import { redeemClaimAction } from '@/app/beyond-the-veil/claim/actions'

export default function ClaimActions({
  token,
  signedIn,
  returnTo,
  shopAdmin,
}: {
  token: string
  signedIn: boolean
  returnTo: string
  shopAdmin: boolean
}) {
  if (!signedIn) {
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
        <a className="btv-btn" href={'/login?next=' + encodeURIComponent(returnTo)}>Sign in to claim this shop</a>
        <a className="btv-btn btv-btn-secondary" href="/signup">Create an account</a>
      </div>
    )
  }

  return (
    <form action={redeemClaimAction} style={{ marginTop: 16 }}>
      <input type="hidden" name="token" value={token} />
      <button type="submit" className="btv-btn">
        {shopAdmin ? 'Claim shop admin access' : 'Claim this shop'}
      </button>
    </form>
  )
}
