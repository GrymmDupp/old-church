export type RelatedShopProduct = {
  id: string
  slug: string
  title: string
  priceLabel: string
  makerName: string
  photo: string | null
  artisan: boolean
}

export type RelatedShopResult = {
  term: string
  products: RelatedShopProduct[]
  moreHref: string
}

export type SupplyItem = {
  label: string
  shopHref: string | null
}

export type SupplyList = {
  items: SupplyItem[]
  gatherHref: string | null
}
