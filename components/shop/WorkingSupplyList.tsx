'use client'

import { useEffect, useState } from 'react'
import GatherSupplies from '@/components/shop/GatherSupplies'
import { matchWorkingSuppliesAction } from '@/app/community/sanctuary/working-table/supply-actions'
import type { SupplyList } from '@/lib/shop/related-types'

export default function WorkingSupplyList({
  items,
}: {
  items: { name: string; keeperId?: string }[]
}) {
  const [list, setList] = useState<SupplyList | null>(null)
  const key = items.map(i => (i.keeperId ?? '') + ':' + i.name).join('|')

  useEffect(() => {
    let cancelled = false
    const payload = items.map(i => ({ name: i.name, keeperId: i.keeperId ?? null }))
    const timer = window.setTimeout(() => {
      matchWorkingSuppliesAction(payload)
        .then(result => {
          if (!cancelled) setList(result)
        })
        .catch(() => {
          if (!cancelled) setList(null)
        })
    }, 250)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
    // key captures the item names without putting notes into the request
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return <GatherSupplies list={list} />
}
