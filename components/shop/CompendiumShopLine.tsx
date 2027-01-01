import { compendiumShopLine } from '@/lib/shop/related-products'

export default async function CompendiumShopLine({ id, name }: { id: string; name: string }) {
  const line = await compendiumShopLine({ id, name })
  if (!line) return null
  return (
    <p className="btv-shop-line">
      <a href={line.href}>{line.text}</a>
    </p>
  )
}
