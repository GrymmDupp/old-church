// Community copy taken VERBATIM from the public Squarespace site (fetched 2026-12-15, read-only).
// Nothing here is invented: schedules, prices and wording are exactly what those pages state.
// Where the Squarespace pages and the Purple Door Codex disagree, see SOURCE_NOTES below.

export const SITE = 'https://www.theoldchurchwiththepurpledoor.com'
export const CODEX_URL = 'https://theoldchurch.grok.me/'

export const ADDRESS = '101 Main Street, Horton, Michigan'

export type Section = {
  slug: 'soul-care-sunday' | 'wytchcraft-night' | 'wheel-of-the-year' | 'guilds' | 'drumming-and-sound'
  title: string
  image?: string
  badge?: string
  /** Public page this copy came from. */
  source: string
  paragraphs: string[]
  facts?: { label: string; value: string }[]
  comingSoon?: boolean
}

export const COMMUNITY_INTRO = {
  heading: 'Welcome to The Old Church With The Purple Door',
  source: SITE + '/community',
  image: '/community/community-chapel.jpg',
  paragraphs: [
    'The Old Church with The Purple Door stands as a beacon of spiritual sovereignty in Horton, Michigan—a reclaimed sacred space where ancient wisdom meets a modern vision of self-sustainability. We are more than just a gathering; we are a vibrant ecosystem for the Pagan, Spiritualist, and Witchy community, dedicated to reclaiming our autonomy and returning to the rhythms of the Earth. By weaving together a diverse tapestry of seekers, we have created a sanctuary where spiritual practice is lived through action. Through the foundational work of our 16 unique Guilds, we provide a safe haven for those ready to deepen their knowledge, share their gifts, and build a life of purpose.',
    'Community is the heartbeat of everything we do, fostered through a consistent rhythm of connection and shared labor. Whether we are gathering for the inclusive warmth of our Soul Care Sunday potlucks, exploring the practical mysteries of our weekly WytchCraft Nights, or tending to the literal roots of our collective future in the Community Garden project, we believe that "having light, we seek to illuminate." Every seed planted and every ritual shared is a step toward a stronger, more resilient collective. Here, you are not defined by titles or degrees, but by your willingness to learn and your commitment to building a life in harmony with Nature and each other.',
  ],
}

export const SECTIONS: Section[] = [
  {
    slug: 'soul-care-sunday',
    title: 'Soul Care Sunday',
    image: '/community/banner-soul-care-sunday.jpg',
    badge: '/community/badge-soul-care-sunday.jpg',
    source: SITE + '/soul-care-sunday  (and the overview on ' + SITE + '/community)',
    paragraphs: [
      'Soul Care Sunday is about doing at least one thing that makes you happy.',
      'Soul Care Sunday is a weekly gathering at the sanctuary in Horton, Michigan. It returns to an older pattern of spiritual life, when people came together around a shared table rather than only in rows of pews. There is still a place for the pastor-and-pews form of church, and many such places exist. What has been harder to find is a table where people can simply arrive, set down a dish, and sit together in the light of the chapel.',
      'Every Soul Care Sunday is a potluck: the noon gathering is Soul Care Sunday Brunch, and the 5:00 PM gathering is Soul Care Sunday Supper. Those who feel drawn to bring something do; others come as they are. In the mix of food, conversation, and the quiet of the space, the point is connection—to one another and to whatever each person calls the divine.',
      'On the turning of the seasons the same table becomes a larger feast. At Ostara, for example, the regular brunch expands into a potluck dinner and ceremony that marks spring’s return. Whether the Sunday is quiet or celebratory, Soul Care Sunday remains a steady place to mark the year together and keep the bonds of community strong.',
      'Soul Care Sunday is open to all faiths and to those who hold no faith at all. We are a pagan-based church offering sanctuary for people drawn to the old ways—before the layers of dogma and the removal of the sacred feminine. Here the divine is understood as Mother, Father, God, Goddess, and the living fusion of those forces in the human body.',
    ],
    facts: [
      { label: 'When', value: 'Every Sunday. The noon gathering is Soul Care Sunday Brunch (doors open at noon, meal begins at 12:30); the 5:00 PM gathering is Soul Care Sunday Supper (doors open at 5:00, meal begins at 5:30). The current time is always listed on the calendar and on the church’s Facebook page.' },
      { label: 'Potluck', value: 'Every Soul Care Sunday is a potluck. Sign up under “What I’m Bringing to the Table” on the gathering’s event page so everyone can see what is coming to the table.' },
      { label: 'Sundays with a special event', value: 'When Drumming, Sound Healing, or another special event falls on a Sunday, the special event takes the lead and the Soul Care Sunday Brunch or Supper potluck folds right into it as part of that event.' },
      { label: 'Where', value: ADDRESS + '. Street parking is available on both sides of the road.' },
      { label: 'What to bring', value: 'Bring nothing, or bring a dish suited to a midday or evening potluck. No alcohol. We never know how many will arrive, yet the table has always held enough.' },
      { label: 'What happens', value: 'The gathering is informal. There is a short welcome and a moment of honoring, followed by conversation around a shared topic. It is not a sermon. People eat, talk, and leave when they are ready. The full gathering lasts about two hours.' },
      { label: 'Cost', value: 'Free. Donations are gratefully accepted.' },
    ],
  },
  {
    slug: 'wytchcraft-night',
    title: 'WytchCraft Night',
    image: '/community/banner-wytchcraft-night.jpg',
    badge: '/community/badge-wytchcraft-night.jpg',
    source: SITE + '/wytchcraftnight  (and the overview on ' + SITE + '/community)',
    paragraphs: [
      'When your inner wytch understands "craft" is majick.',
      'Weekly WytchCraft Night invites you to step into the workshop and turn spiritual theory into tangible majick. Held every Wednesday from 6 PM to 8 PM, starting January 6, 2027, these evenings are a blend of creative fellowship and practical metaphysics. While you sip on provided coffee and tea, the Artisan Guild leads a hands-on "wytch" craft workshop, teaching you how to create sacred tools and items with intentional majickal applications. It is the perfect opportunity to sharpen your skills, learn a new craft, and connect with the community in a space where the "work" of the wytch is celebrated and shared.',
      'WytchCraft Night is open to anyone who wants to make something with intention. No prior experience is required. The evening is led by the Artisan Guild and centers on creating practical majickal tools for your own craft. Each gathering is themed to the current season.',
    ],
    facts: [
      { label: 'When', value: 'Every Wednesday from 6:00 to 8:00 PM ET, starting January 6, 2027.' },
      { label: 'Where', value: ADDRESS + '. Street parking is available on both sides of the road.' },
      { label: 'What to bring', value: 'BYOC (bring your own craft), or use the shared supplies. Coffee and tea are provided.' },
      { label: 'What happens', value: 'The three hours are spent learning and making. There is a short introduction to the seasonal theme, instruction on the project, and time to work. The finished piece is yours to take home and use in your practice.' },
      { label: 'Cost', value: 'Free. Donations are welcome.' },
    ],
  },
  {
    slug: 'wheel-of-the-year',
    title: 'Wheel of the Year',
    image: '/community/banner-wheel-of-the-year.jpg',
    badge: '/community/wheel-of-the-year.jpg',
    source: SITE + '/wheeloftheyear  (and the overview on ' + SITE + '/community)',
    paragraphs: [
      'At The Old Church, we live in harmony with the natural rhythms of the Earth, marking the turning of the seasons through the Wheel of the Year. These eight solar festivals—the solstices, equinoxes, and cross-quarter days—serve as our communal milestones for reflection, gratitude, and majick. On these significant Ceremony Days, our coffee and pastries transition into our traditional Full Potluck Feasts, where the community gathers to share a meal and celebrate the season’s bounty. From the first stirrings of spring to the deep introspection of winter, these celebrations offer us a chance to pause, honor the land, and realign our spirits with the ever-changing cycles of life, death, and rebirth.',
      'The Wheel of the Year marks the eight points where the seasons turn. At The Old Church we gather near each of these days to notice what is ending and what is beginning.',
      'The sabbats fall throughout the year. Four follow the solstices and equinoxes. Four fall on the traditional days between them. The dates for 2027 are shown on the banner above. Gatherings are held at 101 Main Street in Horton, with street parking on both sides of the road.',
      'Anyone is welcome. No prior experience with the Wheel is needed. Ceremony Days run from Noon to 8:00 PM, with a full potluck feast and an evening Ceremony Fyre / Drum & Sound. They are community gatherings, not private coven work.',
      'Each sabbat has its own focus. Yule marks the return of the light. Imbolc watches for the first stirring of the year. Ostara sits at the balance of day and night. Beltane celebrates growth and vitality. Litha holds the peak of the light. Lughnasadh (Lammas) brings the first harvest. Mabon returns to balance and gratitude. Samhain honors the ancestors and the dark half of the year.',
      'The Wheel gives the community a shared rhythm. It is a way to pay attention to the land and keep the seasons from passing unnoticed.',
    ],
  },
  {
    slug: 'drumming-and-sound',
    title: 'Drumming and Sound',
    source: SITE + '/community',
    comingSoon: true,
    paragraphs: [
      'Rhythm & Resonance: Drumming and Sound Healing. Find your center and raise the collective vibration during our monthly Sunday afternoon circles. On the first Sunday of every month, we gather for our Drumming Circle, a high-energy session of rhythmic meditation designed to align our heartbeats. On the second Sunday, we shift into deep restoration with our Sound Healing Circles, using frequency and vibration to facilitate spiritual wellness.',
      'These sessions are uniquely co-hosted by Luminarium Obscura, who contributes their "light and sound" through advanced light projection technology. This partnership adds a mesmerizing visual component to the evening, creating a fully immersive environment where light and sound dance together to deepen your meditative experience. Whether you are looking to release through the power of the drum or receive through the serenity of frequency, these circles offer a sacred space to witness the transformative power of resonance.',
    ],
    facts: [{ label: 'Status', value: 'We are preparing this gathering. Please check the events calendar for upcoming dates.' }],
  },
  {
    slug: 'guilds',
    title: 'The Guilds of The Purple Door',
    image: '/community/guilds-banner.jpg',
    source: SITE + '/community',
    paragraphs: [
      'The Guilds of The Purple Door are the foundational pillars of our community, inspired by the ancient concept of Druidic Groves. More than just interest groups, these 16 specialized guilds function as a self-sustaining internal economy where members learn, master, and share vital skills—ranging from the medicinal wisdom of the Herbalist Guild to the sustainable practices of the Eco Guild and the spiritual guardianship of the Warrior Guild. By joining a guild, you commit to a deeper level of education and contribute your unique light to the collective well-being of the grove. Whether you are seeking to craft physical goods, preserve ancient lore, or facilitate healing, there is a place for your hands and your heart to do meaningful work that reduces our reliance on the outside world and strengthens our bond with each other.',
    ],
  },
]

export const sectionBySlug = (slug: string) => SECTIONS.find(s => s.slug === slug)

/**
 * Google Calendar embeds already published on the public Squarespace pages (read-only views).
 * The app links to these for the live schedule; it does not write to them.
 */
export const PUBLIC_CALENDARS: Record<'soul-care-sunday' | 'wytchcraft-night' | 'wheel-of-the-year', string> = {
  'soul-care-sunday': 'https://calendar.google.com/calendar/embed?height=600&wkst=1&ctz=America%2FDetroit&showPrint=0&src=MGM4MjUzNGMyNGUwNTYxM2Y2Y2FlYzhmNWQwOTM5ZjY3NDE2MDkwMzk5MTNkM2M0MzhmNDcyNDdkYzc3MWRmN0Bncm91cC5jYWxlbmRhci5nb29nbGUuY29t&color=%23d50000',
  'wytchcraft-night': 'https://calendar.google.com/calendar/embed?height=600&wkst=1&ctz=America%2FDetroit&showPrint=0&src=M2I1YjNmNWE0ZWNhOWUzNTM2ZTRhM2E5NDE1ZDEwMjg3Y2NhYmJmYzA1ZTkwZjE0ZjkwYWJmZjkxMDBjMmE4NkBncm91cC5jYWxlbmRhci5nb29nbGUuY29t&color=%23d50000',
  'wheel-of-the-year': 'https://calendar.google.com/calendar/embed?height=600&wkst=1&ctz=America%2FDetroit&showPrint=0&src=NzA0YWRmMWMxYmZlYzcyZDhhMGIwZjFjNTE5NjAyZWY4YWExNjlmZWE0Y2QyOWJjYzM5NWI0YmYyYTg5NTBjZEBncm91cC5jYWxlbmRhci5nb29nbGUuY29t&src=MGM4MjUzNGMyNGUwNTYxM2Y2Y2FlYzhmNWQwOTM5ZjY3NDE2MDkwMzk5MTNkM2M0MzhmNDcyNDdkYzc3MWRmN0Bncm91cC5jYWxlbmRhci5nb29nbGUuY29t&src=YjVjNTljNTZkMTI1ZjU2ZWYxZGE4YmI4ZDA4NjI5ZDNmYWZhNGY0MzYxZjQyZGZmZTE0NDAxNDRhMTQyOGJlYkBncm91cC5jYWxlbmRhci5nb29nbGUuY29t&src=M2I1YjNmNWE0ZWNhOWUzNTM2ZTRhM2E5NDE1ZDEwMjg3Y2NhYmJmYzA1ZTkwZjE0ZjkwYWJmZjkxMDBjMmE4NkBncm91cC5jYWxlbmRhci5nb29nbGUuY29t&src=MTBkMzA1NTY5NGYyNWY4YWJlMTUxNTZhMmRmMDZhZGRjNGMwY2U2ZWEwMjIwYTk4ZjNmNWE2NmUwZjQ2NmUwM0Bncm91cC5jYWxlbmRhci5nb29nbGUuY29t&color=%23d81b60&color=%23d50000&color=%23d50000&color=%23d50000&color=%23f6bf26',
}

/** Where each Squarespace/Codex source page now lives in the app. */
export const SOURCE_MAP: { source: string; app: string; note?: string }[] = [
  { source: SITE + '/community', app: '/community (intro, section summaries), /community/guilds' },
  { source: SITE + '/soul-care-sunday', app: '/community/soul-care-sunday' },
  { source: SITE + '/wytchcraftnight', app: '/community/wytchcraft-night' },
  { source: SITE + '/wheeloftheyear', app: '/community/wheel-of-the-year' },
  { source: CODEX_URL + '  (events)', app: '/community/events' },
  { source: CODEX_URL + '  (16 guilds, guild language)', app: '/community/guilds, /community/guilds/[id]' },
  { source: CODEX_URL + '  (shelves: plants, trees, wheel, moons, terms, tools, minerals, ...)', app: '/community/codex, /community/codex/[shelf], /community/codex/[shelf]/[entry]' },
  { source: CODEX_URL + '  (search)', app: '/community/search' },
  { source: CODEX_URL + '  (journal)', app: '/community/journal', note: 'The Compendium keeps the journal in the browser (localStorage). In the app it is stored per member in Supabase, private to them.' },
]

/**
 * Differences between the two sources. Reported as-is; the app does not pick a winner silently.
 */
export const SOURCE_NOTES: { topic: string; squarespace: string; codex: string; handling: string }[] = [
  {
    topic: 'Lughnasadh vs Lammas',
    squarespace: 'The Wheel of the Year page names the festival "Lughnasadh".',
    codex: 'The Compendium wheel shelf names it "Lammas" (and "Litha (Midsummer)" for Litha).',
    handling: 'The app shows the Squarespace name in church copy and the Compendium name on the Compendium shelf. Same festival, different spelling; owner to choose one.',
  },
  {
    topic: 'Wheel of the Year dates',
    squarespace: 'Says "The dates for 2027 are shown on the banner above", but the banner image carries the festival names only, so no 2027 dates are readable as text.',
    codex: 'Compendium shelf entries carry 2025 dates (e.g. Samhain Oct 31, 2025). Compendium events list church ceremony days: Samhain Nov 1, 2026; Yule Dec 20, 2026; Imbolc Jan 31, 2027.',
    handling: 'The Purple Door Database Keeper cleanup (2026-12-19) supplied 2027 dates for all eight festivals (USNO solstice/equinox moments in Detroit time; standard dates otherwise). The app now shows them on /community/wheel-of-the-year and /community/events, labelled as festival dates, alongside the Compendium 2025 reference dates. Ceremony-day events from the Compendium calendar stay the church’s gathering dates.',
  },
  {
    topic: 'Soul Care Sunday: brunch vs potluck',
    squarespace: 'Weekly potluck, doors at noon (meal 12:30) or 5:00 (meal 5:30), about two hours, free.',
    codex: 'Events are titled "Soul Care Sunday Brunch: …" at noon–2 PM or 5–7 PM (one evening runs 5–9 PM as "Friends Giving Thanks"). Not every Sunday is listed.',
    handling: 'Times agree (noon / 5 PM, ~2 hours). The Compendium list is a partial snapshot, so the app says "every Sunday" from the Squarespace page and treats the Compendium list as themed events.',
  },
  {
    topic: 'Bond Fyre',
    squarespace: 'Not mentioned on any community page fetched.',
    codex: 'Communal fires on moon dates, weekday evenings (e.g. Full Hunter’s Moon, Mon Oct 26, 2026, 6:45–8:45 PM).',
    handling: 'Shown on the events page as Compendium events. Owner to confirm they should appear on the public site too.',
  },
  {
    topic: 'WytchCraft Night and drumming/sound circles in the Compendium events',
    squarespace: 'The public site copy once listed WytchCraft Night monthly; WytchCraft Night is now weekly on Wednesdays, 6–8 PM ET, free with donations welcome, BYOC. Drumming (first Sunday) and Sound Healing (second Sunday) circles are marked "Coming Soon".',
    codex: 'The Compendium events list contains no WytchCraft Night, drumming or sound-healing sessions.',
    handling: 'Shown from Squarespace copy only. Note that a second-Sunday sound-healing circle and a Soul Care Sunday on the same afternoon would overlap; the public site does not say how they fit together.',
  },
  {
    topic: 'Guilds',
    squarespace: '"16 unique Guilds"; names the Herbalist, Eco, Warrior and Artisan guilds in copy.',
    codex: 'Lists the same 16 guilds with descriptions (Alchemist, Ancestor, Animal, Artisan, Astrology, Divination, Eco, Elder, Forager, Healer, Herbalist, Lore, Musician, Oracle, Warrior, Witchling), plus apprentice/journeyman/master ranks.',
    handling: 'Consistent. Guild descriptions and rank language come from the Compendium; the framing copy is from Squarespace.',
  },
  {
    topic: 'Broken or empty links on the public /community page',
    squarespace: 'The WytchCraft "More Information" button points to /soul-care-sunday-1, which returns 404; the Wheel and Guilds "More Information" buttons have no link. The pages /wytchcraftnight and /wheeloftheyear exist.',
    codex: 'n/a',
    handling: 'The app links straight to the working pages. Owner may want to fix those buttons in Squarespace (the app does not touch the site).',
  },
  {
    topic: 'Community Garden project',
    squarespace: 'The /community intro names a "Community Garden project", but no garden page exists (/community-garden returns 404).',
    codex: 'No garden content.',
    handling: 'Mentioned only in the intro copy. No garden page or schedule is invented.',
  },
  {
    topic: 'Ceremony Day timing',
    squarespace: 'The Wheel page calls the gatherings "evenings"; /community says Ceremony Days turn the coffee and pastries into Full Potluck Feasts.',
    codex: 'Ceremony Days run noon to 8 PM (e.g. Samhain Nov 1, 2026; Yule Dec 20, 2026; Imbolc Jan 31, 2027).',
    handling: 'Both shown; the live calendar is the source of truth for the actual hours.',
  },
]
