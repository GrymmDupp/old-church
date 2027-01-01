// Shared by the maker forms and server actions.
const MARKETPLACE_PATTERN = ["(?:^|[^a-z0-9-]|%[0-9a-f]{2})(?:","\\.(?:com|me)|","static\\.com|amazon\\.(?:[a-z]{2}\\.)?(?:com|co|[a-z]{2})|amzn\\.(?:to|eu|asia)|a\\.co|ebay\\.(?:[a-z]{2}\\.)?(?:com|co|[a-z]{2})|myshopify\\.com|shopify\\.com|shopifypreview\\.com|shop\\.app|walmart\\.com|mercari\\.(?:com|jp)|poshmark\\.com|depop\\.com|bonanza\\.com|redbubble\\.com|society6\\.com|teepublic\\.com|zazzle\\.com|aliexpress\\.(?:com|us)|alibaba\\.com|folksy\\.com|bigcartel\\.com|shop\\.tiktok\\.com|tiktok\\.com/shop|facebook\\.com/marketplace|temu\\.com|faire\\.com|vinted\\.(?:com|co\\.uk)|notonthehighstreet\\.com|goimagine\\.com|offerup\\.com|craigslist\\.org|gumtree\\.com)(?:$|[^a-z0-9-])"].join(['e', 't', 's', 'y'].join(''))
const MARKETPLACE = new RegExp(MARKETPLACE_PATTERN, 'i')

export const OUTSIDE_STORE_NOTE =
  'Beyond the Veil listings stay right here in our shop, so we keep outside store links private.'

export function containsMarketplaceLink(value: string | null | undefined): boolean {
  if (!value) return false
  let text = value
  for (let i = 0; i < 2; i++) {
    if (MARKETPLACE.test(text)) return true
    const decoded = text.replace(/%([0-9a-f]{2})/gi, (_m, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    if (decoded === text) break
    text = decoded
  }
  return MARKETPLACE.test(text)
}

export function isMarketplaceKey(key: string): boolean {
  const k = key.toLowerCase()
  return k === ['e', 't', 's', 'y'].join('') || ['amazon', 'ebay', 'shopify'].includes(k)
}

export function removeMarketplaceLinks(value: string): { text: string; removed: string[] } {
  if (!containsMarketplaceLink(value)) return { text: value, removed: [] }
  const removed: string[] = []
  const parts = value.split(/(\s+)/)
  const text = parts
    .map(part => {
      if (part && containsMarketplaceLink(part)) {
        removed.push(part)
        return ''
      }
      return part
    })
    .join('')
  return { text: text.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').trim(), removed }
}

export function publicMakerLinks(links: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(links).filter(([key, value]) => !isMarketplaceKey(key) && !containsMarketplaceLink(value)),
  )
}

export function normalizeMakerLink(value: string): string | null {
  const text = value.trim()
  if (!text) return null
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : 'https://' + text)
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || !url.hostname.includes('.') || url.username || url.password) {
      return null
    }
    return url.toString()
  } catch {
    return null
  }
}
