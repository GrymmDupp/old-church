export const GLOSS_CATEGORY_ART: Record<string, { src: string; label: string }> = {
  plants: { src: '/community/glossarium/plants.webp', label: 'plants' },
  trees: { src: '/community/glossarium/trees.webp', label: 'trees' },
  baneful: { src: '/canva/compendium/category_pics/baneful.webp', label: 'baneful plants' },
  minerals: { src: '/community/glossarium/minerals.webp', label: 'crystals and stones' },
  tools: { src: '/canva/compendium/category_pics/altar.webp', label: 'ritual tools' },
  deities: { src: '/community/glossarium/deities.webp', label: 'deities and folklore' },
  wheel: { src: '/community/glossarium/wheel.webp', label: 'Sabbats and the Wheel of the Year' },
  moons: { src: '/community/glossarium/full-moons.webp', label: 'the moon' },
  zodiac: { src: '/canva/compendium/category_pics/astrology.webp', label: 'astrology' },
  colors: { src: '/community/glossarium/colors.webp', label: 'colors' },
  terms: { src: '/community/glossarium/terms.webp', label: 'books and magical words' },
  'traditions-paths': { src: '/community/glossarium/traditions-paths.webp', label: 'Traditions & Paths' },
}

export function glossCategoryArt(category: string) {
  const c = category.toLowerCase()
  const aliases: Record<string, string> = {
    plant: 'plants', worts: 'plants', forager: 'plants', tree: 'trees',
    crystal: 'minerals', crystals: 'minerals', stone: 'minerals', stones: 'minerals',
    tool: 'tools', deity: 'deities', beings: 'deities',
    sabbat: 'wheel', sabbats: 'wheel', 'full-moons': 'moons', 'new-moons': 'moons', moon: 'moons',
    astrology: 'zodiac',
  }
  return Object.prototype.hasOwnProperty.call(GLOSS_CATEGORY_ART, aliases[c] ?? c)
    ? GLOSS_CATEGORY_ART[aliases[c] ?? c]
    : GLOSS_CATEGORY_ART.terms
}
