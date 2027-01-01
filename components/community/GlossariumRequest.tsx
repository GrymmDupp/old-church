'use client'

import { useEffect, useRef } from 'react'

export default function GlossariumRequest({ slug }: { slug: string }) {
  const sent = useRef<string | null>(null)
  useEffect(() => {
    if (sent.current === slug) return
    sent.current = slug
    fetch('/api/community/glossarium/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug }),
      keepalive: true,
    }).catch(() => {})
  }, [slug])
  return null
}
