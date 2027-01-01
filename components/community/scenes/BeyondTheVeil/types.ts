export interface BtvSceneProduct {
  id: string
  slug: string
  title: string
  category: string
  story?: string | null
  makerName?: string | null
  priceCents: number | null
  pricePending?: boolean
  photos: string[]
  /** Optional V2 3D scan URL (e.g., GLB phone scan for hero pieces). */
  modelGlbUrl?: string | null
  /** Optional poster image shown while a V2 3D model loads. */
  modelPosterUrl?: string | null
  /** Optional subtle glow tint for Hold It Up to the Light. */
  glowTint?: 'amber' | 'moonlight' | 'emerald' | 'violet'
}

export interface BtvStationHotspot {
  x: number
  y: number
  label: string
  action: 'station' | 'shelf'
  target: string
}

export interface BtvBoutiqueStation {
  id: string
  label: string
  title: string
  caption: string
  assetSlug: string
  /** Timestamp in seconds inside boutique-walkthrough.mp4 (null for doorway still). */
  videoTime: number | null
  shelfId: string
  categoryLabel: string
  categoryMatches: string[]
  hotspots: BtvStationHotspot[]
}

export function formatBtvScenePrice(
  product: Pick<BtvSceneProduct, 'priceCents' | 'pricePending'>,
): string {
  if (product.pricePending || product.priceCents === null || Number.isNaN(product.priceCents)) {
    return 'Price pending'
  }
  const dollars = product.priceCents / 100
  return Number.isInteger(dollars) ? '$' + dollars : '$' + dollars.toFixed(2)
}

export const BTV_BOUTIQUE_STATIONS: BtvBoutiqueStation[] = [
  {
    id: 'welcome',
    label: 'Doorway',
    title: 'Step inside Beyond the Veil',
    caption:
      'Welcome to our shop at 101 Main St in Horton. Branches hang overhead, a warm lamp glows in the bay window, and the shelves are waiting for you.',
    assetSlug: 'station-00-welcome',
    videoTime: null,
    shelfId: 'tea',
    categoryLabel: 'Tea things',
    categoryMatches: ['tea', 'glass', 'bottle'],
    hotspots: [
      { x: 46, y: 72, label: 'Tea table', action: 'station', target: 'tea' },
      { x: 28, y: 53, label: 'Celestial shelf', action: 'station', target: 'books' },
      { x: 78, y: 46, label: 'Window bottles', action: 'shelf', target: 'tea' },
    ],
  },
  {
    id: 'clothing',
    label: 'Clothing',
    title: 'The Brick Wall Clothing Rack',
    caption:
      'Against the old Horton brick, handmade layers, vintage pieces, and crocheted cauldron bags hang ready to browse.',
    assetSlug: 'station-06-clothing',
    videoTime: 2.0,
    shelfId: 'clothing',
    categoryLabel: 'Clothing',
    categoryMatches: ['clothing', 'bag', 'purse', 'textile', 'doil', 'hat'],
    hotspots: [
      { x: 45, y: 54, label: 'Browse clothing', action: 'shelf', target: 'clothing' },
      { x: 79, y: 48, label: 'Handmade bags', action: 'shelf', target: 'clothing' },
    ],
  },
  {
    id: 'scales',
    label: 'Scales',
    title: 'Balance Scales & Curiosities',
    caption:
      'Two vintage brass scales rest on deep plum cloth among raw crystals, quiet dolls, and one-of-a-kind oddities.',
    assetSlug: 'station-04-scales',
    videoTime: 6.0,
    shelfId: 'scales',
    categoryLabel: 'Dolls & curiosities',
    categoryMatches: ['doll', 'curios', 'crystal', 'mineral', 'dream', 'wreath', 'altar'],
    hotspots: [
      { x: 54, y: 61, label: 'Balance scales & stones', action: 'shelf', target: 'scales' },
      { x: 54, y: 28, label: 'Curiosities crate', action: 'shelf', target: 'scales' },
    ],
  },
  {
    id: 'candles',
    label: 'Candles',
    title: 'The Candle & Incense Altar',
    caption:
      'Hand-dipped tapers, glass cauldron candles, pentacle stands, and fragrant incense bundles rest together on this dark wooden shelf.',
    assetSlug: 'station-03-candles',
    videoTime: 8.6,
    shelfId: 'candles',
    categoryLabel: 'Candles',
    categoryMatches: ['candle', 'incense', 'sabbat', 'votive', 'chime'],
    hotspots: [
      { x: 42, y: 62, label: 'Hand-dipped candles', action: 'shelf', target: 'candles' },
      { x: 76, y: 72, label: 'Incense bundles', action: 'shelf', target: 'candles' },
    ],
  },
  {
    id: 'books',
    label: 'Grimoires',
    title: 'Celestial Wall & Grimoires',
    caption:
      'Framed sun and moon prints hang above shelves of hand-sewn books, blank journals, and keepsake vessels.',
    assetSlug: 'station-05-celestial',
    videoTime: 12.8,
    shelfId: 'books',
    categoryLabel: 'Books & grimoires',
    categoryMatches: ['book', 'journal', 'grimoire', 'paper'],
    hotspots: [
      { x: 38, y: 65, label: 'Books & grimoires', action: 'shelf', target: 'books' },
      { x: 22, y: 40, label: 'Wall hangings', action: 'station', target: 'tea' },
    ],
  },
  {
    id: 'tea',
    label: 'Tea window',
    title: 'Teacups & Sunlit Bottles',
    caption:
      'A soft lamp glows beside rows of cobalt and amber glass, above a round tea table filled with teapots and ruby saucers.',
    assetSlug: 'station-02-tea-window',
    videoTime: 17.5,
    shelfId: 'tea',
    categoryLabel: 'Tea things',
    categoryMatches: ['tea', 'teapot', 'glass', 'bottle', 'goblet'],
    hotspots: [
      { x: 54, y: 73, label: 'Teapots & cups', action: 'shelf', target: 'tea' },
      { x: 66, y: 35, label: 'Apothecary bottles', action: 'shelf', target: 'tea' },
    ],
  },
  {
    id: 'dresser',
    label: 'Counter',
    title: 'The White Dresser Counter',
    caption:
      'Beneath the moon-phase banner and arched ceiling branches, rings, amulets, and velvet trays catch the window light.',
    assetSlug: 'station-01-dresser',
    videoTime: 21.5,
    shelfId: 'dresser',
    categoryLabel: 'Jewelry',
    categoryMatches: ['jewelry', 'ring', 'bracelet', 'amulet', 'pendant'],
    hotspots: [
      { x: 76, y: 71, label: 'Jewelry trays', action: 'shelf', target: 'dresser' },
      { x: 18, y: 44, label: 'Moon banner', action: 'station', target: 'tea' },
      { x: 42, y: 82, label: 'Handmade bags', action: 'shelf', target: 'clothing' },
    ],
  },
]
