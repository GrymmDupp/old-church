import type { SupplyList } from '@/lib/shop/related-types'

export default function GatherSupplies({ list }: { list: SupplyList | null }) {
  if (!list || list.items.length === 0) return null
  return (
    <section className="btv-supply" aria-label="Gather your supplies">
      <h3>Gather your supplies</h3>
      <ul>
        {list.items.map((item, i) => (
          <li key={item.label + i}>
            {item.label}
            {item.shopHref ? (
              <a className="btv-supply-link" href={item.shopHref}>in our shop</a>
            ) : null}
          </li>
        ))}
      </ul>
      {list.gatherHref ? (
        <a className="btv-supply-gather" href={list.gatherHref}>Gather these from Beyond the Veil</a>
      ) : null}
    </section>
  )
}
