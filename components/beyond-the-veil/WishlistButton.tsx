'use client'

import { useState } from 'react'
import { toggleWishlistAction } from '@/app/beyond-the-veil/wishlist-actions'

export default function WishlistButton({
  productId,
  saved,
  signedIn,
  returnTo,
}: {
  productId: string
  saved: boolean
  signedIn: boolean
  returnTo: string
}) {
  const [on, setOn] = useState(saved)
  const [prompt, setPrompt] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!signedIn) {
    return (
      <div className="btv-wish">
        <button type="button" className="btv-wish-btn" aria-pressed="false" onClick={() => setPrompt(true)}>
          <span aria-hidden="true">♡</span> Save to my Altar Wishlist
        </button>
        {prompt && (
          <p className="btv-muted" role="status">
            Sign in to save this piece to your private Altar Wishlist.{' '}
            <a href={'/login?next=' + encodeURIComponent(returnTo)}>Sign in</a>
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="btv-wish">
      <button
        type="button"
        className={'btv-wish-btn' + (on ? ' is-saved' : '')}
        aria-pressed={on}
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          const next = !on
          setOn(next)
          const result = await toggleWishlistAction(productId, next)
          if (!result.ok) setOn(!next)
          setBusy(false)
        }}
      >
        <span aria-hidden="true">{on ? '♥' : '♡'}</span> {on ? 'Saved to my Altar Wishlist' : 'Save to my Altar Wishlist'}
      </button>
    </div>
  )
}
