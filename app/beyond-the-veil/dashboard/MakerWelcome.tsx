'use client'

import { useState } from 'react'
import { dismissMakerWelcomeAction } from './studio-actions'

export default function MakerWelcome() {
  const [hidden, setHidden] = useState(false)
  const [failed, setFailed] = useState(false)

  if (hidden) return null

  return (
    <section className="btv-panel btv-welcome" aria-labelledby="maker-welcome-title">
      <h2 id="maker-welcome-title">Welcome to your shop</h2>
      <ol>
        <li>Add a piece with a photo, a name, and a price. If you do not know the price yet, leave it blank.</li>
        <li>Open My pieces to show or hide a piece in the shop, or to edit it.</li>
        <li>Check Questions &amp; reservations when a shopper writes to you.</li>
      </ol>
      {failed && <p role="alert">We could not save that. Please try again.</p>}
      <form
        action={async () => {
          await dismissMakerWelcomeAction()
        }}
        onSubmit={(event) => {
          event.preventDefault()
          setFailed(false)
          setHidden(true)
          dismissMakerWelcomeAction()
            .then((saved) => {
              if (!saved) {
                setHidden(false)
                setFailed(true)
              }
            })
            .catch(() => {
              setHidden(false)
              setFailed(true)
            })
        }}
      >
        <button type="submit" className="btv-btn">Got it</button>
      </form>
    </section>
  )
}
