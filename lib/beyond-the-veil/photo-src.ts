/** Mobile srcset for optimized shop photos that ship with a 640px "-640.webp" companion. */
export function btvPhotoSrcSet(src: string): string | undefined {
  if (!src.startsWith('/beyond-the-veil/products/') || !src.endsWith('.webp') || src.endsWith('-640.webp')) return undefined
  return src.replace(/\.webp$/, '-640.webp') + ' 640w, ' + src + ' 1600w'
}

export const BTV_CARD_SIZES = '(max-width: 640px) 92vw, (max-width: 1100px) 45vw, 320px'
