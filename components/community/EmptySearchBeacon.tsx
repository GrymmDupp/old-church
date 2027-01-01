'use client'

import { useEffect } from 'react'
import { trackBetaEvent } from './BetaTelemetryTracker'

// Logs a zero-result Compendium search (search term only, scrubbed server-side too).
export default function EmptySearchBeacon({ query }: { query: string }) {
  useEffect(() => {
    const q = query.trim()
    if (q) trackBetaEvent('search_empty', q, '/community/search')
  }, [query])
  return null
}
