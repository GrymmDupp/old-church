'use client'

import { useEffect } from 'react'

export default function ClaimReturnCookie({ path }: { path: string }) {
  useEffect(() => {
    if (!path.startsWith('/beyond-the-veil/claim/')) return
    document.cookie = 'btv_claim_next=' + encodeURIComponent(path) + '; Path=/; Max-Age=3600; SameSite=Lax'
  }, [path])
  return null
}
