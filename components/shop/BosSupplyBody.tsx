import { Fragment, type ReactNode } from 'react'
import Md from '@/components/community/Md'
import type { SupplyItem, SupplyList } from '@/lib/shop/related-types'

const wordChar = new RegExp("[\\p{L}\\p{N}]", 'u')

function contains(text: string, label: string): boolean {
  const hay = text.toLowerCase()
  const needle = label.trim().toLowerCase()
  if (!needle) return false
  let from = 0
  while (from <= hay.length) {
    const i = hay.indexOf(needle, from)
    if (i < 0) return false
    const before = i > 0 ? hay[i - 1] : ''
    const after = hay[i + needle.length] ?? ''
    if ((!before || !wordChar.test(before)) && (!after || !wordChar.test(after))) return true
    from = i + 1
  }
  return false
}

function clean(line: string): string {
  return line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim().toLowerCase()
}

export function ShopSupplyLink({ item }: { item: SupplyItem }) {
  if (!item.shopHref) return null
  return (
    <>
      {' '}
      <a className="btv-supply-link" href={item.shopHref} aria-label={item.label + ' — in our shop'}>
        in our shop
      </a>
    </>
  )
}

export function unplacedShopItems(body: string, list: SupplyList | null): SupplyItem[] {
  return (list?.items ?? []).filter(item => item.shopHref && !contains(body, item.label))
}

export default function BosSupplyBody({
  body,
  markdown,
  list,
}: {
  body: string
  markdown: boolean
  list: SupplyList | null
}) {
  const lines = body.replace(/\r/g, '').split('\n')
  const byLine = new Map<string, SupplyItem[]>()
  const inBody = (list?.items ?? []).filter(item => item.shopHref && contains(body, item.label))

  for (const item of inBody) {
    const target =
      lines.find(line => clean(line) === item.label.trim().toLowerCase()) ??
      lines.find(line => contains(line, item.label))
    if (target !== undefined) byLine.set(target, [...(byLine.get(target) ?? []), item])
  }

  const used = new Set<string>()
  function suffix(line: string): ReactNode {
    const key = line.replace(/\r/g, '')
    const items = byLine.get(key)
    if (!items || used.has(key)) return null
    used.add(key)
    return items.map((item, i) => <ShopSupplyLink key={item.label + i} item={item} />)
  }

  return (
    <div className="btv-inline-supplies">
      {markdown ? (
        <Md text={body} suffix={suffix} />
      ) : (
        <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
          {body.split('\n').map((line, i) => (
            <Fragment key={i}>
              {i > 0 ? '\n' : null}
              {line}
              {suffix(line)}
            </Fragment>
          ))}
        </p>
      )}
      {list?.gatherHref ? (
        <a className="btv-supply-gather" href={list.gatherHref}>Gather these from Beyond the Veil</a>
      ) : null}
    </div>
  )
}
