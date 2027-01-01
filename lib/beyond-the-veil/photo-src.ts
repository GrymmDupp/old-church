export function hasRealPhoto(product: { photos: string[] }): boolean {
  return product.photos.some(photo => typeof photo === 'string' && photo.trim().length > 0)
}

/** Stable ordering: photographed pieces first, keeping the existing order within each group. */
export function photosFirst<T extends { photos: string[] }>(products: T[]): T[] {
  return [...products.filter(hasRealPhoto), ...products.filter(p => !hasRealPhoto(p))]
}

/** Mobile srcset for optimized shop photos that ship with a 640px "-640.webp" companion. */
export function btvPhotoSrcSet(src: string): string | undefined {
  if (src.startsWith('https://nqqpadkdvvjodoeptyqu.supabase.co/storage/v1/object/public/btv-product-photos/house-harvest/') && src.endsWith('.webp')) {
    return src.endsWith('-640.webp') ? undefined : src.replace(/\.webp$/, '-640.webp') + ' 640w, ' + src + ' 1080w'
  }
  if (!src.startsWith('/beyond-the-veil/products/') || !src.endsWith('.webp') || src.endsWith('-640.webp')) return undefined
  return src.replace(/\.webp$/, '-640.webp') + ' 640w, ' + src + ' 1600w'
}

export const BTV_CARD_SIZES = '(max-width: 640px) 92vw, (max-width: 1100px) 45vw, 320px'
