// Structured 2027 data for The Purple Door Daily Majickal Planner (planner_2027).
// Astronomy dates (New Moons, Full Moons, Equinoxes/Solstices, Eclipses) verified against
// USNO Eastern Time (America/Detroit) and 2027 ephemeris data.
//
// Drop-in replacement path:
// When Purple Door Database Keeper delivers the final 2027 Canva export JSON
// (from DAF1tY4Mh-I) and extracted artwork under /public/planner-2027/, replace or
// merge the PLANNER_2027_DATA object below — zero UI refactor required.

import {
  PLANNER_2027_END_DATE,
  PLANNER_2027_START_DATE,
  PLANNER_2027_YEAR,
  type BirthFlowerRef,
  type BirthStoneRef,
  type MoonPhaseGuideItem,
  type Planner2027AssetManifest,
  type Planner2027DataBundle,
  type PlannerAstroNote,
  type PlannerMonthMeta,
  type PlannerMoonEvent,
  type PlannerSabbatEvent,
  type PlannerWortOfWeek,
  type WeekdayCorrespondence,
} from './types'

export const PLANNER_2027_ASSETS: Planner2027AssetManifest = {
  nyxMotif: '/planner-2027/nyx-motif.png',
  divider: '/planner-2027/divider.webp',
  wolfFullMoon: '/planner-2027/moon-wolf-full.png',
  moonCycleStrip: '/planner-2027/moon-cycle-strip.webp',
  wordmark: '/planner-2027/wordmark-daily-planner.webp',
  logo: '/planner-2027/logo-purple-door.webp',
  pentacle: '/planner-2027/pentacle-rose-copper.png',
  crescentMoonFace: '/planner-2027/crescent-moon-face.webp',
  spiderWebDrape: '/planner-2027/spider-web-drape.webp',
  yaagImage: '/planner-2027/yaag-2027.webp',
  yaagDownload: '/planner-2027/yaag-2027.png',
  borders: {
    pageVines: '/planner-2027/borders/page-border-vines-rose-copper.webp',
    left: '/planner-2027/borders/vine-border-left-rose-copper.webp',
    right: '/planner-2027/borders/vine-border-right-rose-copper.webp',
    lowerLeft: '/planner-2027/borders/vine-border-lower-left-rose-copper.webp',
    bottom: '/planner-2027/borders/vine-border-bottom-rose-copper.webp',
    cornerTopLeft: '/planner-2027/borders/vine-corner-top-left-rose-copper.webp',
    cornerBottomLeft: '/planner-2027/borders/vine-corner-bottom-left-rose-copper.webp',
    cornerBottomRight: '/planner-2027/borders/vine-corner-bottom-right-rose-copper.webp',
    cornerTopLeftIvory: '/planner-2027/borders/vine-corner-top-left-ivory.webp',
    cornerBottomLeftIvory: '/planner-2027/borders/vine-corner-bottom-left-ivory.webp',
    cornerBottomRightIvory: '/planner-2027/borders/vine-corner-bottom-right-ivory.webp',
    filigreeSide: '/planner-2027/filigree-side-rose-copper.webp',
  },
  moonPhases: {
    new: '/planner-2027/moon-new.png',
    waxing_crescent: '/planner-2027/moon-waxing-crescent.png',
    first_quarter: '/planner-2027/moon-first-quarter.png',
    waxing_gibbous: '/planner-2027/moon-waxing-gibbous.png',
    full: '/planner-2027/moon-full.png',
    waning_gibbous: '/planner-2027/moon-waning-gibbous.png',
    last_quarter: '/planner-2027/moon-last-quarter.png',
    waning_crescent: '/planner-2027/moon-waning-crescent.png',
  },
  planetarySymbols: {
    Sun: '/planner-2027/planet-sun.png',
    Moon: '/planner-2027/planet-moon.png',
    Mars: '/planner-2027/planet-mars.png',
    Mercury: '/planner-2027/planet-mercury.png',
    Jupiter: '/planner-2027/planet-jupiter.png',
    Venus: '/planner-2027/planet-venus.png',
    Saturn: '/planner-2027/planet-saturn.png',
  },
}

const MONTHS_2027: PlannerMonthMeta[] = [
  {
    month: 1,
    name: 'January',
    shortName: 'Jan',
    mantra: 'I root myself in quiet clarity and welcome the slow return of light.',
    birthFlower: 'Carnation & Snowdrop',
    birthFlowerMeaning: 'Enduring devotion, resilience, and first hope through winter.',
    birthFlowerImage: '/planner-2027/flower-01.webp',
    birthStone: 'Garnet',
    birthStoneMeaning: 'Protection, steadfast energy, warm hearth fire, and loyalty.',
    birthStoneImage: '/planner-2027/stone-01.webp',
    zodiacNotes: 'Capricorn season through Jan 19 (structure, discipline, ancestral roots); Aquarius season begins Jan 20 (vision, community, innovation).',
    fullMoonName: 'Wolf Moon',
    themeNote: 'Seal your Day 1 Letter to Self, honor rest, and set steady winter intentions.',
  },
  {
    month: 2,
    name: 'February',
    shortName: 'Feb',
    mantra: 'I tend the spark beneath the frost and honor what is quietly awakening.',
    birthFlower: 'Violet & Primrose',
    birthFlowerMeaning: 'Faithfulness, humility, protective sweetness, and early spring.',
    birthFlowerImage: '/planner-2027/flower-02.webp',
    birthStone: 'Amethyst',
    birthStoneMeaning: 'Spiritual calm, lucid dreaming, intuition, and clear boundaries.',
    birthStoneImage: '/planner-2027/stone-02.webp',
    zodiacNotes: 'Aquarius season through Feb 18; Pisces season begins Feb 18 (dreams, compassion, intuitive craft). First eclipse season opens Feb 6–20.',
    fullMoonName: 'Snow Moon',
    themeNote: 'Imbolc candlework, purification, and gentle tending during Mercury retrograde.',
  },
  {
    month: 3,
    name: 'March',
    shortName: 'Mar',
    mantra: 'I meet the turning equinox in balance, ready to plant with intention.',
    birthFlower: 'Daffodil & Jonquil',
    birthFlowerMeaning: 'Renewal, fresh beginnings, unguarded joy, and clearing winter air.',
    birthFlowerImage: '/planner-2027/flower-03.webp',
    birthStone: 'Aquamarine & Bloodstone',
    birthStoneMeaning: 'Steady voice, courage through change, cleansing waters, and grounding.',
    birthStoneImage: '/planner-2027/stone-03.webp',
    zodiacNotes: 'Pisces season through Mar 20; Aries season begins with the Spring Equinox (Mar 20, 4:25 p.m. EDT) — the astrological new year.',
    fullMoonName: 'Worm Moon',
    themeNote: 'Ostara balance rites, seed blessing, and stepping out of Mercury retrograde.',
  },
  {
    month: 4,
    name: 'April',
    shortName: 'Apr',
    mantra: 'I trust my momentum as every green shoot rises toward the sun.',
    birthFlower: 'Daisy & Sweet Pea',
    birthFlowerMeaning: 'Innocence, fresh perception, gratitude, and joyful connection.',
    birthFlowerImage: '/planner-2027/flower-04.webp',
    birthStone: 'Diamond & Clear Quartz',
    birthStoneMeaning: 'Clarity, amplification of intention, unbreakable resolve, and light.',
    birthStoneImage: '/planner-2027/stone-04.webp',
    zodiacNotes: 'Aries season through Apr 19; Taurus season begins Apr 20 (earthly pleasure, gardens, craft, steadiness). All planets direct Apr 12 – May 8!',
    fullMoonName: 'Pink Moon',
    themeNote: 'The sole all-direct sky window of 2027 begins Apr 12 (Jupiter direct) — prime time for launches and garden magic.',
  },
  {
    month: 5,
    name: 'May',
    shortName: 'May',
    mantra: 'I weave beauty, vitality, and reverence into every living thing I tend.',
    birthFlower: 'Lily of the Valley & Hawthorn',
    birthFlowerMeaning: 'Returned happiness, threshold protection, heart magic, and bloom.',
    birthFlowerImage: '/planner-2027/flower-05.webp',
    birthStone: 'Emerald',
    birthStoneMeaning: 'Abundance, heart wisdom, green craft, and enduring growth.',
    birthStoneImage: '/planner-2027/stone-05.webp',
    zodiacNotes: 'Taurus season through May 20; Gemini season begins May 21 (curiosity, storytelling, herb notes, winged messengers).',
    fullMoonName: 'Flower Moon',
    themeNote: 'Beltane fire and ribbon craft, wild foraging logs, and celebrating blossoming vitality.',
  },
  {
    month: 6,
    name: 'June',
    shortName: 'Jun',
    mantra: 'I stand in the fullness of the light and gather wisdom from its warmth.',
    birthFlower: 'Rose & Honeysuckle',
    birthFlowerMeaning: 'Devotion, sweet bonds, protection of the hearth, and radiant heart.',
    birthFlowerImage: '/planner-2027/flower-06.webp',
    birthStone: 'Pearl, Moonstone & Alexandrite',
    birthStoneMeaning: 'Lunar ebb and flow, emotional poise, intuition, and transformation.',
    birthStoneImage: '/planner-2027/stone-06.webp',
    zodiacNotes: 'Gemini season through Jun 21; Cancer season begins with the Summer Solstice (Jun 21, 10:11 a.m. EDT). Mercury retrograde Jun 10 – Jul 4.',
    fullMoonName: 'Strawberry Moon',
    themeNote: 'Litha midsummer solar magic, drying first herbs, and tending home & family ties.',
  },
  {
    month: 7,
    name: 'July',
    shortName: 'Jul',
    mantra: 'I honor the tide of my emotions and shelter the sacred spark within.',
    birthFlower: 'Larkspur & Water Lily',
    birthFlowerMeaning: 'Open heart, lighthearted grace, rebirth, and serene depth.',
    birthFlowerImage: '/planner-2027/flower-07.webp',
    birthStone: 'Ruby',
    birthStoneMeaning: 'Courage, life force, passionate devotion, and solar protection.',
    birthStoneImage: '/planner-2027/stone-07.webp',
    zodiacNotes: 'Cancer season through Jul 22; Leo season begins Jul 22 (creativity, heart fire, proud authenticity). Jupiter enters Virgo Jul 26. Second eclipse season opens Jul 18.',
    fullMoonName: 'Buck Moon',
    themeNote: 'High summer stillness, water blessings, and deep dreaming as Neptune turns retrograde.',
  },
  {
    month: 8,
    name: 'August',
    shortName: 'Aug',
    mantra: 'I gather the fruits of my steady labor with gratitude and share the loaf.',
    birthFlower: 'Gladiolus & Poppy',
    birthFlowerMeaning: 'Strength of character, remembrance, dreamwork, and restful peace.',
    birthFlowerImage: '/planner-2027/flower-08.webp',
    birthStone: 'Peridot & Sardonyx',
    birthStoneMeaning: 'Radiant warmth, release of stale heaviness, strength, and luck.',
    birthStoneImage: '/planner-2027/stone-08.webp',
    zodiacNotes: 'Leo season through Aug 22; Virgo season begins Aug 23 (harvest sorting, herbal apothecary, daily devotion). Rare double New Moon month (Aug 2 & Aug 31)!',
    fullMoonName: 'Sturgeon Moon',
    themeNote: 'Lughnasadh (Lammas) first harvest, preserving botanicals, and navigating the Aug 2 total solar eclipse.',
  },
  {
    month: 9,
    name: 'September',
    shortName: 'Sep',
    mantra: 'I weigh what I have sown with gentle honesty and give thanks for enough.',
    birthFlower: 'Aster & Morning Glory',
    birthFlowerMeaning: 'Starry wisdom, patience, enduring love, and quiet farewells.',
    birthFlowerImage: '/planner-2027/flower-09.webp',
    birthStone: 'Sapphire',
    birthStoneMeaning: 'Discernment, truth, calm focus, and celestial protection.',
    birthStoneImage: '/planner-2027/stone-09.webp',
    zodiacNotes: 'Virgo season through Sep 22; Libra season begins with the Autumn Equinox (Sep 23, 2:02 a.m. EDT).',
    fullMoonName: 'Harvest Moon',
    themeNote: 'Mabon thanksgiving, pantry blessings, and aligning craft with the shortening days.',
  },
  {
    month: 10,
    name: 'October',
    shortName: 'Oct',
    mantra: 'I walk beside the turning leaves and listen closely to the ancestral whisper.',
    birthFlower: 'Marigold & Cosmos',
    birthFlowerMeaning: 'Ancestral warmth, protective flame, order, and golden harmony.',
    birthFlowerImage: '/planner-2027/flower-10.webp',
    birthStone: 'Opal & Tourmaline',
    birthStoneMeaning: 'Seership, iridescent intuition, grounding shield, and psychic clarity.',
    birthStoneImage: '/planner-2027/stone-10.webp',
    zodiacNotes: 'Libra season through Oct 22; Scorpio season begins Oct 23 (depth, shadow work, lineage). Peak retrograde window Oct 7–17 (Mercury, Saturn, Uranus, Neptune & Pluto).',
    fullMoonName: 'Hunter’s Moon',
    themeNote: 'Samhain altar tending, ancestor remembrance, and honest reflection as the veil thins.',
  },
  {
    month: 11,
    name: 'November',
    shortName: 'Nov',
    mantra: 'I release what has completed its season and keep my hearth steady and warm.',
    birthFlower: 'Chrysanthemum',
    birthFlowerMeaning: 'Honored longevity, quiet cheer, fidelity, and protective comfort.',
    birthFlowerImage: '/planner-2027/flower-11.webp',
    birthStone: 'Topaz & Citrine',
    birthStoneMeaning: 'Hearth warmth, clear speech, abundance through winter, and joy.',
    birthStoneImage: '/planner-2027/stone-11.webp',
    zodiacNotes: 'Scorpio season through Nov 21; Sagittarius season begins Nov 22 (meaning-making, hearth stories, distant lanterns).',
    fullMoonName: 'Beaver Moon',
    themeNote: 'Deep autumn nesting, gratitude lists, simmering potions, and preparing winter stores.',
  },
  {
    month: 12,
    name: 'December',
    shortName: 'Dec',
    mantra: 'I rest in the longest dark, trusting the returning sun and my own becoming.',
    birthFlower: 'Narcissus & Holly',
    birthFlowerMeaning: 'Evergreen protection, goodwill, hope in frost, and quiet rebirth.',
    birthFlowerImage: '/planner-2027/flower-12.webp',
    birthStone: 'Turquoise, Tanzanite & Blue Zircon',
    birthStoneMeaning: 'Safe passage, ancient wisdom, calm breath, and luminous vision.',
    birthStoneImage: '/planner-2027/stone-12.webp',
    zodiacNotes: 'Sagittarius season through Dec 21; Capricorn season begins with the Winter Solstice (Dec 21, 9:42 p.m. EST). Neptune direct Dec 15; Saturn direct Dec 23 (Aries all year).',
    fullMoonName: 'Cold Moon',
    themeNote: 'Yule evergreens and candlelight, closing out the year, and preparing for Day 366.',
  },
]

// Verified 2027 Moon Phases from Canva planner DAHe4Fw4uBY (US Eastern Time / America/Detroit)
const MOONS_2027: PlannerMoonEvent[] = [
  { date: '2027-01-07', phase: 'new', name: 'New Moon in Capricorn', timeLabel: '3:24 PM EST', zodiac: 'Capricorn', note: 'Steady winter goal-setting and foundational vows.' },
  { date: '2027-01-22', phase: 'full', name: 'Wolf Moon (Supermoon)', timeLabel: '7:17 AM EST', zodiac: 'Leo', isSupermoon: true, note: 'Closest Full Moon (Supermoon) of 2027 — courage, pack, and hearth warmth.' },
  { date: '2027-02-06', phase: 'eclipse_solar', name: 'New Moon & Annular Solar Eclipse', timeLabel: '10:56 AM EST', zodiac: '17° Aquarius', note: 'Exact New Moon 10:56 AM EST; annular solar eclipse peaks 11:00 AM EST (17° Aquarius) & Lunar New Year.' },
  { date: '2027-02-20', phase: 'eclipse_lunar', name: 'Snow Moon (Supermoon) & Penumbral Lunar Eclipse', timeLabel: '6:23 PM EST', zodiac: '1° Virgo', isSupermoon: true, note: 'Supermoon at 6:23 PM EST; penumbral lunar eclipse peaks 6:13 PM EST (1° Virgo).' },
  { date: '2027-03-08', phase: 'new', name: 'New Moon in Pisces', timeLabel: '4:29 AM EST', zodiac: 'Pisces', note: 'Dream journals, divination cleansing, and spring readiness.' },
  { date: '2027-03-22', phase: 'full', name: 'Worm Moon', timeLabel: '6:43 AM EDT', zodiac: 'Libra', note: 'First full moon after Ostara — balance and renewal.' },
  { date: '2027-04-06', phase: 'new', name: 'New Moon in Aries', timeLabel: '7:51 PM EDT', zodiac: 'Aries', note: 'Fresh spark and bold first steps.' },
  { date: '2027-04-20', phase: 'full', name: 'Pink Moon', timeLabel: '6:27 PM EDT', zodiac: 'Scorpio', note: 'Blooming phlox, deep truth, and all-direct sky energy.' },
  { date: '2027-05-06', phase: 'new', name: 'New Moon in Taurus', timeLabel: '6:58 AM EDT', zodiac: 'Taurus', note: 'Garden blessings, abundance, and embodied care.' },
  { date: '2027-05-20', phase: 'full', name: 'Flower Moon', timeLabel: '6:59 AM EDT', zodiac: 'Sagittarius', note: 'Peak spring bloom, joyful craft, and expansion.' },
  { date: '2027-06-04', phase: 'new', name: 'New Moon in Gemini', timeLabel: '3:40 PM EDT', zodiac: 'Gemini', note: 'Words, spells on paper, and curious study.' },
  { date: '2027-06-18', phase: 'full', name: 'Strawberry Moon', timeLabel: '8:44 PM EDT', zodiac: 'Capricorn', note: 'Sweet harvest, solstice threshold, and enduring craft.' },
  { date: '2027-07-03', phase: 'new', name: 'New Moon in Cancer', timeLabel: '11:02 PM EDT', zodiac: 'Cancer', note: 'Home altar renewal, tenderness, and protection.' },
  { date: '2027-07-18', phase: 'eclipse_lunar', name: 'Buck Moon & Penumbral Lunar Eclipse', timeLabel: '11:44 AM EDT', zodiac: '25° Capricorn', note: 'Full Moon at 11:44 AM EDT; penumbral lunar eclipse peaks 12:03 PM EDT (25° Capricorn).' },
  { date: '2027-08-02', phase: 'eclipse_solar', name: 'New Moon & Total Solar Eclipse', timeLabel: '6:05 AM EDT', zodiac: '9° Leo', note: 'First of two August new moons (exact New Moon 6:05 AM EDT); total solar eclipse peaks 6:07 AM EDT (9° Leo).' },
  { date: '2027-08-17', phase: 'eclipse_lunar', name: 'Sturgeon Moon & Penumbral Lunar Eclipse', timeLabel: '3:28 AM EDT', zodiac: '24° Aquarius', note: 'Full Moon at 3:28 AM EDT; penumbral lunar eclipse peaks 3:14 AM EDT (24° Aquarius).' },
  { date: '2027-08-31', phase: 'new', name: 'Black Moon (Second New Moon)', timeLabel: '1:41 PM EDT', zodiac: 'Virgo', note: 'Rare second new moon of August — quiet reset before autumn.' },
  { date: '2027-09-15', phase: 'full', name: 'Harvest Moon', timeLabel: '7:03 PM EDT', zodiac: 'Pisces', note: 'Full moon closest to the Sep 23 equinox — gratitude & gathering.' },
  { date: '2027-09-29', phase: 'new', name: 'New Moon in Libra', timeLabel: '10:36 PM EDT', zodiac: 'Libra', note: 'Harmonizing partnerships, peace, and seasonal balance.' },
  { date: '2027-10-15', phase: 'full', name: 'Hunter’s Moon', timeLabel: '9:47 AM EDT', zodiac: 'Aries', note: 'Preparing winter provisions and ancestral gratitude.' },
  { date: '2027-10-29', phase: 'new', name: 'New Moon in Scorpio', timeLabel: '9:36 AM EDT', zodiac: 'Scorpio', note: 'Just before Samhain — dark-moon reflection and shadow work.' },
  { date: '2027-11-13', phase: 'full', name: 'Beaver Moon', timeLabel: '10:25 PM EST', zodiac: 'Taurus', note: 'Sheltering, hearth tending, and grounding comforts.' },
  { date: '2027-11-27', phase: 'new', name: 'New Moon in Sagittarius', timeLabel: '10:24 PM EST', zodiac: 'Sagittarius', note: 'Hope through the dark half and visions for 2028.' },
  { date: '2027-12-13', phase: 'full', name: 'Cold Moon', timeLabel: '11:08 AM EST', zodiac: 'Gemini', note: 'Final full moon of 2027 (no Blue Moon in 2027) — clarity and quiet wonder.' },
  { date: '2027-12-27', phase: 'new', name: 'New Moon in Capricorn', timeLabel: '3:12 PM EST', zodiac: 'Capricorn', note: 'Final new moon of 2027 — preparing to unseal your Day 366 letter.' },
]

// Matches lib/community/sky.ts SABBATS_2027
const SABBATS_2027: PlannerSabbatEvent[] = [
  { date: '2027-02-01', name: 'Imbolc', altName: 'Candlemas / Brigid’s Day', theme: 'First stirring of light, hearth fire, purification', ritualPrompt: 'Light a white or rose-copper candle and name one seed you are sheltering until spring.' },
  { date: '2027-03-20', name: 'Ostara', altName: 'Spring Equinox • 4:25 PM EDT', theme: 'Equal light and dark, fertility, fresh balance', ritualPrompt: 'Bless three small intentions for growth and place something green on your altar.' },
  { date: '2027-05-01', name: 'Beltane', altName: 'May Day', theme: 'Vitality, passion, union of earth and sky', ritualPrompt: 'Braid three colored ribbons representing what you wish to weave together this season.' },
  { date: '2027-06-21', name: 'Litha', altName: 'Summer Solstice • 10:11 AM EDT', theme: 'Peak sun, abundance, herbal potency', ritualPrompt: 'Gather or honor a sun-kissed herb and note the brightest blessings of your year so far.' },
  { date: '2027-08-01', name: 'Lughnasadh (Lammas)', altName: 'First Harvest', theme: 'First harvest, gratitude, craft and bread', ritualPrompt: 'Share food or gratitude for one harvest your patience brought into being.' },
  { date: '2027-09-23', name: 'Mabon', altName: 'Autumn Equinox • 2:02 AM EDT', theme: 'Second harvest, balance, thanksgiving', ritualPrompt: 'Balance one thing you are harvesting against one thing you are ready to release.' },
  { date: '2027-10-31', name: 'Samhain', altName: 'All Hallows / Witches’ New Year', theme: 'Ancestors, thin veil, rest and remembrance', ritualPrompt: 'Set a candle and small cup of water for your beloved dead and write a name you honor.' },
  { date: '2027-12-21', name: 'Yule', altName: 'Winter Solstice • 9:42 PM EST', theme: 'Longest night, returning sun, evergreen hope', ritualPrompt: 'Keep a quiet vigil with candlelight and reflect on how you have grown since Day 1.' },
]

// Verified 2027 retrogrades, seasons & eclipses from Canva planner DAHe4Fw4uBY (US Eastern Time)
const ASTRO_NOTES_2027: PlannerAstroNote[] = [
  { date: '2027-01-01', endDate: '2027-02-08', kind: 'retrograde', title: 'Uranus Retrograde (from Sep 10, 2026)', note: 'Retrograde Sep 10, 2026 – Feb 8, 2027. Revisit innovation and freedom.' },
  { date: '2027-01-01', endDate: '2027-04-12', kind: 'retrograde', title: 'Jupiter Retrograde (from Dec 12, 2026)', note: 'Retrograde Dec 12, 2026 – Apr 12, 2027. Review beliefs, growth, and abundance.' },
  { date: '2027-01-02', kind: 'astronomical', title: 'Earth at Perihelion', note: 'Closest to the Sun — 9:33 PM EST.' },
  { date: '2027-01-22', kind: 'astronomical', title: 'Wolf Supermoon', note: '7:17 AM EST — closest Full Moon of 2027.' },
  { date: '2027-01-10', endDate: '2027-04-01', kind: 'retrograde', title: 'Mars Retrograde', note: 'Jan 10 – Apr 1, 2027. Slow down, reassess effort and boundaries.' },
  { date: '2027-02-06', kind: 'eclipse', title: 'Annular Solar Eclipse', note: '11:00 AM EST · 17° Aquarius.' },
  { date: '2027-02-08', kind: 'direct', title: 'Uranus Direct', note: 'Ends retrograde begun Sep 10, 2026.' },
  { date: '2027-02-09', endDate: '2027-03-03', kind: 'retrograde', title: 'Mercury Retrograde (1 of 3)', note: 'Feb 9 – Mar 3 (Pisces → Aquarius). Pause, double-check messages, revisit drafts.' },
  { date: '2027-02-20', kind: 'eclipse', title: 'Snow Supermoon & Penumbral Lunar Eclipse', note: 'Supermoon 6:23 PM EST; penumbral eclipse peaks 6:13 PM EST · 1° Virgo.' },
  { date: '2027-03-03', kind: 'direct', title: 'Mercury Direct', note: 'Direct in Aquarius; communications clear gradually.' },
  { date: '2027-03-14', kind: 'astronomical', title: 'Daylight Saving Time Begins', note: 'Clocks spring forward at 2:00 AM EST → 3:00 AM EDT (US Eastern).' },
  { date: '2027-03-20', kind: 'equinox', title: 'Spring Equinox (Ostara)', note: '4:25 PM EDT — Sun enters Aries.' },
  { date: '2027-04-01', kind: 'direct', title: 'Mars Direct', note: 'Momentum returns after winter review.' },
  { date: '2027-04-12', kind: 'direct', title: 'Jupiter Direct — All Planets Direct Window Begins', note: 'Ends retrograde begun Dec 12, 2026. Zero planets retrograde Apr 12 – May 8.' },
  { date: '2027-05-08', endDate: '2027-10-17', kind: 'retrograde', title: 'Pluto Retrograde', note: 'May 8 – Oct 17, 2027. Deep inner review and transformation.' },
  { date: '2027-06-10', endDate: '2027-07-04', kind: 'retrograde', title: 'Mercury Retrograde (2 of 3)', note: 'Jun 10 – Jul 4 (Cancer → Gemini). Tend home conversations, backups, and nostalgia.' },
  { date: '2027-06-21', kind: 'solstice', title: 'Summer Solstice (Litha)', note: '10:11 AM EDT — Sun enters Cancer.' },
  { date: '2027-07-04', kind: 'direct', title: 'Mercury Direct', note: 'Direct in Gemini.' },
  { date: '2027-07-05', kind: 'astronomical', title: 'Earth at Aphelion', note: 'Farthest from the Sun — 1:06 AM EDT.' },
  { date: '2027-07-09', endDate: '2027-12-15', kind: 'retrograde', title: 'Neptune Retrograde', note: 'Jul 9 – Dec 15, 2027. Discern illusion from intuition.' },
  { date: '2027-07-18', kind: 'eclipse', title: 'Penumbral Lunar Eclipse', note: '12:03 PM EDT · 25° Capricorn.' },
  { date: '2027-07-26', kind: 'astronomical', title: 'Jupiter Enters Virgo', note: 'Expands craft, devotion, herbal study, and practical harvest.' },
  { date: '2027-08-02', kind: 'eclipse', title: 'Total Solar Eclipse', note: '6:07 AM EDT · 9° Leo.' },
  { date: '2027-08-09', endDate: '2027-12-23', kind: 'retrograde', title: 'Saturn Retrograde', note: 'Aug 9 – Dec 23, 2027 (Saturn in Aries all year). Refine long-term commitments.' },
  { date: '2027-08-17', kind: 'eclipse', title: 'Penumbral Lunar Eclipse', note: '3:14 AM EDT · 24° Aquarius.' },
  { date: '2027-08-31', kind: 'astronomical', title: 'Black Moon (Second August New Moon)', note: '1:41 PM EDT — second new moon in August.' },
  { date: '2027-09-15', endDate: '2028-01-01', kind: 'retrograde', title: 'Uranus Retrograde (into Feb 12, 2028)', note: 'Sep 15, 2027 – Feb 12, 2028.' },
  { date: '2027-09-23', kind: 'equinox', title: 'Autumn Equinox (Mabon)', note: '2:02 AM EDT — Sun enters Libra (note Sep 23 in 2027).' },
  { date: '2027-10-07', endDate: '2027-10-28', kind: 'retrograde', title: 'Mercury Retrograde (3 of 3)', note: 'Oct 7 – Oct 28 (Scorpio → Libra). Peak 5-planet retrograde window Oct 7–17.' },
  { date: '2027-10-17', kind: 'direct', title: 'Pluto Direct', note: 'Direct after 5 months of inner review.' },
  { date: '2027-10-28', kind: 'direct', title: 'Mercury Direct', note: 'Direct in Libra.' },
  { date: '2027-11-07', kind: 'astronomical', title: 'Daylight Saving Time Ends', note: 'Clocks fall back at 2:00 AM EDT → 1:00 AM EST (US Eastern).' },
  { date: '2027-12-15', kind: 'direct', title: 'Neptune Direct', note: 'Direct after summer-autumn dreaming.' },
  { date: '2027-12-21', kind: 'solstice', title: 'Winter Solstice (Yule)', note: '9:42 PM EST — Sun enters Capricorn.' },
  { date: '2027-12-23', kind: 'direct', title: 'Saturn Direct', note: 'Saturn completes retrograde (in Aries all year). Note: Venus has NO retrograde in 2027.' },
]

// 53 curated weekly Wort of the Week seeds — safe to replace directly with Gussy's Canva list.
const WORT_SEEDS: Omit<PlannerWortOfWeek, 'weekNumber' | 'startDate' | 'endDate'>[] = [
  { wort: 'Rosemary', latinName: 'Salvia rosmarinus', correspondence: 'Remembrance, protection, mental clarity', prompt: 'Place a sprig by your tea or journal to seal your Day 1 intention.' },
  { wort: 'Pine', latinName: 'Pinus strobus', correspondence: 'Purification, grounding, endurance in winter', prompt: 'What evergreen strength carries you through cold weeks?' },
  { wort: 'Thyme', latinName: 'Thymus vulgaris', correspondence: 'Courage, gentle cleansing, restful sleep', prompt: 'Notice where small courage serves better than loud effort.' },
  { wort: 'Bay Laurel', latinName: 'Laurus nobilis', correspondence: 'Wishes, clarity, victory, discernment', prompt: 'Write one clear word on a bay leaf to honor this week.' },
  { wort: 'Snowdrop / Angelica', latinName: 'Angelica archangelica', correspondence: 'Protection, threshold hope, Imbolc light', prompt: 'How is light quietly returning to one corner of your life?' },
  { wort: 'Lavender', latinName: 'Lavandula angustifolia', correspondence: 'Calm, peace, dreamwork, purification', prompt: 'Where can you soften tension before sleep this week?' },
  { wort: 'Cedar', latinName: 'Thuja occidentalis', correspondence: 'Shelter, ancestral strength, sacred space', prompt: 'Tend one threshold in your home with quiet gratitude.' },
  { wort: 'Mugwort', latinName: 'Artemisia vulgaris', correspondence: 'Intuition, liminal dreaming, lunar sight', prompt: 'Keep a notepad by your bed and capture one dream image.' },
  { wort: 'Vervain', latinName: 'Verbena officinalis', correspondence: 'Sacred speech, peace, creative focus', prompt: 'Speak one honest, kind sentence you have been postponing.' },
  { wort: 'Yarrow', latinName: 'Achillea millefolium', correspondence: 'Boundaries, healing, courage, divination', prompt: 'Draw one protective boundary that frees your energy.' },
  { wort: 'Nettle', latinName: 'Urtica dioica', correspondence: 'Vitality, spring awakening, protection', prompt: 'What nourishes you back to strength after winter?' },
  { wort: 'Dandelion', latinName: 'Taraxacum officinale', correspondence: 'Resilience, wishes, sunny persistence', prompt: 'Honor one humble habit that keeps you steady.' },
  { wort: 'Cleavers', latinName: 'Galium aparine', correspondence: 'Clearing stagnation, spring flow, loyalty', prompt: 'What clutter—physical or mental—can you release?' },
  { wort: 'Violet', latinName: 'Viola odorata', correspondence: 'Humility, gentle love, calm protection', prompt: 'Notice one quiet beauty that asks for no applause.' },
  { wort: 'Chamomile', latinName: 'Matricaria chamomilla', correspondence: 'Comfort, patience, gentle abundance', prompt: 'Brew warmth for yourself when the week feels hurried.' },
  { wort: 'Mint', latinName: 'Mentha spp.', correspondence: 'Refreshment, clarity, welcoming energy', prompt: 'Invite one breeze of fresh energy into your workspace.' },
  { wort: 'Plantain', latinName: 'Plantago major', correspondence: 'Repair, grounding, traveler’s comfort', prompt: 'Where in your routine would steady care soothe friction?' },
  { wort: 'Hawthorn', latinName: 'Crataegus monogyna', correspondence: 'Heart protection, threshold magic, Beltane', prompt: 'What keeps your heart both open and safely tended?' },
  { wort: 'Rose', latinName: 'Rosa spp.', correspondence: 'Devotion, self-tenderness, harmony', prompt: 'Offer yourself the kindness you readily give others.' },
  { wort: 'Elderflower', latinName: 'Sambucus nigra', correspondence: 'Blessing, thresholds, liminal wisdom', prompt: 'Pause before a decision and listen to your quieter knowing.' },
  { wort: 'Lemon Balm', latinName: 'Melissa officinalis', correspondence: 'Joy, calm focus, bee blessings', prompt: 'Name one tiny delight worth savoring today.' },
  { wort: 'Fennel', latinName: 'Foeniculum vulgare', correspondence: 'Protection, clear sight, strength', prompt: 'Where does plain-spoken honesty simplify the path?' },
  { wort: 'Basil', latinName: 'Ocimum basilicum', correspondence: 'Hearth warmth, prosperity, peace', prompt: 'Bless your kitchen table or next shared meal.' },
  { wort: 'Honeysuckle', latinName: 'Lonicera spp.', correspondence: 'Sweetness, abundance, intuitive clarity', prompt: 'Let sweetness meet discipline in your solstice week.' },
  { wort: 'St. John’s Wort', latinName: 'Hypericum perforatum', correspondence: 'Midsummer sun, courage, protection', prompt: 'Bottle one memory of sunlight for the darker months.' },
  { wort: 'Calendula', latinName: 'Calendula officinalis', correspondence: 'Warmth, renewal, cheering protection', prompt: 'Tend something that makes your home glow.' },
  { wort: 'Meadowsweet', latinName: 'Filipendula ulmaria', correspondence: 'Peace, harmony, clear heart', prompt: 'Where can you choose ease over unnecessary friction?' },
  { wort: 'Borage', latinName: 'Borago officinalis', correspondence: 'Steady courage, lightness, star bloom', prompt: 'Face one lingering task with calm, bright courage.' },
  { wort: 'Mullein', latinName: 'Verbascum thapsus', correspondence: 'Lantern light, grounding, protection', prompt: 'What lantern guides you through uncertainty right now?' },
  { wort: 'Feverfew', latinName: 'Tanacetum parthenium', correspondence: 'Clarity, soothing, protection from overload', prompt: 'Step away from noise for ten unbroken minutes.' },
  { wort: 'Wheat / Oatstraw', latinName: 'Avena sativa', correspondence: 'Lughnasadh (Lammas) harvest, nourishment, gratitude', prompt: 'Celebrate one quiet fruit of your labor this year.' },
  { wort: 'Blackberry', latinName: 'Rubus fruticosus', correspondence: 'Abundance, hedge protection, turning tide', prompt: 'Take stock of what you have already gathered.' },
  { wort: 'Goldenrod', latinName: 'Solidago spp.', correspondence: 'Late-summer fortune, warmth, resilience', prompt: 'Notice the riches already blooming along your roadside.' },
  { wort: 'Sunflower', latinName: 'Helianthus annuus', correspondence: 'Vitality, devotion, clear intention', prompt: 'Turn your face toward the project that actually energizes you.' },
  { wort: 'Sage', latinName: 'Salvia officinalis', correspondence: 'Wisdom, hearth cleansing, longevity', prompt: 'Honor the lessons you earned across the summer.' },
  { wort: 'Echinacea', latinName: 'Echinacea purpurea', correspondence: 'Strengthening, offering, grounded vitality', prompt: 'Reinforce one habit that supports your wellbeing.' },
  { wort: 'Catnip', latinName: 'Nepeta cataria', correspondence: 'Play, home comfort, gentle joy', prompt: 'Make room for harmless delight and rest.' },
  { wort: 'Apple Blossom / Leaf', latinName: 'Malus domestica', correspondence: 'Mabon balance, wisdom, love, renewal', prompt: 'Weigh gratitude and release as autumn begins.' },
  { wort: 'Marigold', latinName: 'Tagetes spp.', correspondence: 'Ancestral lanterns, warmth, memory', prompt: 'Recall a story passed down by someone you love.' },
  { wort: 'Rowan', latinName: 'Sorbus aucuparia', correspondence: 'Protection, clear sight, threshold care', prompt: 'Keep watch over your energy as the nights lengthen.' },
  { wort: 'Chrysanthemum', latinName: 'Chrysanthemum spp.', correspondence: 'Endurance, honoring the dead, calm joy', prompt: 'Offer quiet thanks to those who came before you.' },
  { wort: 'Wormwood', latinName: 'Artemisia absinthium', correspondence: 'Release, psychic clarity, deep focus', prompt: 'What outdated habit is ready to be laid to rest?' },
  { wort: 'Cinnamon', latinName: 'Cinnamomum spp.', correspondence: 'Warmth, prosperity, protection, speed', prompt: 'Stir warmth and intention into your morning cup.' },
  { wort: 'Clove', latinName: 'Syzygium aromaticum', correspondence: 'Ancestral warmth, protection, focus', prompt: 'Set a protective boundary around your quiet evenings.' },
  { wort: 'Juniper', latinName: 'Juniperus communis', correspondence: 'Clearing, threshold protection, peace', prompt: 'Refresh your doorway or altar as Samhain fades.' },
  { wort: 'Nutmeg', latinName: 'Myristica fragrans', correspondence: 'Comfort, good fortune, cozy intuition', prompt: 'Slow your pace and savor warm autumn nourishment.' },
  { wort: 'Ginger', latinName: 'Zingiber officinale', correspondence: 'Inner hearth fire, momentum, vitality', prompt: 'What keeps your fire warm on gray days?' },
  { wort: 'Cardamom', latinName: 'Elettaria cardamomum', correspondence: 'Sweetness, clarity, gentle conversation', prompt: 'Check in with someone whose voice warms you.' },
  { wort: 'Star Anise', latinName: 'Illicium verum', correspondence: 'Clarity, divination, lunar peace', prompt: 'Reflect beneath the quiet dark of late autumn.' },
  { wort: 'Mistletoe / Evergreen', latinName: 'Viscum / Picea', correspondence: 'Protection, peace, promise of spring', prompt: 'Place a green bough in sight as winter deepens.' },
  { wort: 'Holly', latinName: 'Ilex aquifolium', correspondence: 'Yule protection, resilience, goodwill', prompt: 'Honor the longest night with gentle candlelight.' },
  { wort: 'Frankincense', latinName: 'Boswellia sacra', correspondence: 'Sacred stillness, clarity, year’s close', prompt: 'Look back across 2027 with tenderness and pride.' },
  { wort: 'White Pine & Bay', latinName: 'Pinus / Laurus', correspondence: 'Closing the circle, Day 366 renewal', prompt: 'Unseal your Day 1 Letter to Self and welcome 2028.' },
]

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

function buildWortsOfWeek(): PlannerWortOfWeek[] {
  const weeks: PlannerWortOfWeek[] = []
  // Jan 1, 2027 is Friday. Week 1: Fri Jan 1 – Sat Jan 2. Weeks 2–53: Sunday–Saturday.
  // Final window ends on 2028-01-01 (Day 366).
  let cursor: string = PLANNER_2027_START_DATE
  let i = 0
  while (cursor <= PLANNER_2027_END_DATE && i < WORT_SEEDS.length) {
    const [y, m, d] = cursor.split('-').map(Number)
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
    const daysToSat = 6 - dow
    let end = addDaysIso(cursor, daysToSat)
    if (end > PLANNER_2027_END_DATE) end = PLANNER_2027_END_DATE
    weeks.push({
      weekNumber: i + 1,
      startDate: cursor,
      endDate: end,
      ...WORT_SEEDS[i],
    })
    cursor = addDaysIso(end, 1)
    i++
  }
  return weeks
}

const DAILY_MAJICK: WeekdayCorrespondence[] = [
  {
    weekday: 0,
    dayName: 'Sunday',
    themeTitle: 'Soul Care Sunday',
    planet: 'Sun',
    planetSymbol: '☉',
    element: 'Fire',
    colors: ['Warm Gold', 'Amber', 'Ivory', 'Rose Copper'],
    metals: ['Gold', 'Brass'],
    herbs: ['Chamomile', 'Calendula', 'Rosemary', 'Cinnamon'],
    stones: ['Citrine', 'Sunstone', 'Amber', 'Tiger’s Eye'],
    intentions: ['Vitality', 'Rest & Joy', 'Confidence', 'Blessings', 'Community'],
    promptLabel: 'Soul Care Sunday',
    promptHint: 'How will you refill your cup, rest your body, and honor your warmth today?',
    imagePath: '/planner-2027/planet-sun.png',
  },
  {
    weekday: 1,
    dayName: 'Monday',
    themeTitle: 'Majickal Monday',
    planet: 'Moon',
    planetSymbol: '☽',
    element: 'Water',
    colors: ['Silver', 'Pearl', 'Soft Lavender', 'White'],
    metals: ['Silver'],
    herbs: ['Mugwort', 'Lavender', 'Jasmine', 'Lemon Balm'],
    stones: ['Moonstone', 'Selenite', 'Pearl', 'Amethyst'],
    intentions: ['Intuition', 'Dreams', 'Hearth & Home', 'Emotional Peace'],
    promptLabel: 'Deep Dive & Lunar Check-In',
    promptHint: 'What is your intuition whispering as this week opens?',
    imagePath: '/planner-2027/planet-moon.png',
  },
  {
    weekday: 2,
    dayName: 'Tuesday',
    themeTitle: 'Tarot Tuesday',
    planet: 'Mars',
    planetSymbol: '♂',
    element: 'Fire',
    colors: ['Burnished Clay', 'Garnet', 'Deep Red', 'Iron'],
    metals: ['Iron', 'Steel'],
    herbs: ['Nettle', 'Ginger', 'Black Pepper', 'Pine'],
    stones: ['Garnet', 'Carnelian', 'Bloodstone', 'Red Jasper'],
    intentions: ['Courage', 'Protection', 'Boundaries', 'Momentum', 'Divination'],
    promptLabel: 'Tarot Tuesday Pull',
    promptHint: 'Record your card (or rune) and how its message meets today’s bold step.',
    imagePath: '/planner-2027/planet-mars.png',
  },
  {
    weekday: 3,
    dayName: 'Wednesday',
    themeTitle: 'Wortcunning Wednesday',
    planet: 'Mercury',
    planetSymbol: '☿',
    element: 'Air',
    colors: ['Sage', 'Lavender', 'Rose Copper', 'Slate'],
    metals: ['Mercury (symbolic)', 'Silvered alloys'],
    herbs: ['Mint', 'Fennel', 'Thyme', 'Dill'],
    stones: ['Fluorite', 'Moss Agate', 'Aventurine', 'Citrine'],
    intentions: ['Study & Writing', 'Herbal Lore', 'Communication', 'Travel'],
    promptLabel: 'Wortcunning Wednesday & Wort of the Week',
    promptHint: 'Study this week’s plant ally — aroma, folklore, safe culinary/tea notes, or altar use.',
    imagePath: '/planner-2027/planet-mercury.png',
  },
  {
    weekday: 4,
    dayName: 'Thursday',
    themeTitle: 'Abundance Thursday',
    planet: 'Jupiter',
    planetSymbol: '♃',
    element: 'Air / Fire',
    colors: ['Plum', 'Amethyst', 'Royal Violet', 'Copper'],
    metals: ['Tin', 'Brass'],
    herbs: ['Sage', 'Nutmeg', 'Basil', 'Cedar'],
    stones: ['Amethyst', 'Lapis Lazuli', 'Turquoise', 'Pyrite'],
    intentions: ['Prosperity', 'Generosity', 'Wisdom', 'Growth', 'Good Fortune'],
    promptLabel: 'Deep Dive: Expansion & Gratitude',
    promptHint: 'Where is abundance already quietly moving in your world?',
    imagePath: '/planner-2027/planet-jupiter.png',
  },
  {
    weekday: 5,
    dayName: 'Friday',
    themeTitle: 'Beauty & Heart Friday',
    planet: 'Venus',
    planetSymbol: '♀',
    element: 'Earth / Water',
    colors: ['Rose Clay', 'Blush', 'Moss Green', 'Ivory'],
    metals: ['Copper'],
    herbs: ['Rose', 'Yarrow', 'Catnip', 'Cardamom'],
    stones: ['Rose Quartz', 'Emerald', 'Malachite', 'Rhodonite'],
    intentions: ['Love', 'Friendship', 'Art & Craft', 'Harmony', 'Self-Tenderness'],
    promptLabel: 'Deep Dive: Heart & Craft',
    promptHint: 'What beauty, creative act, or bond are you tending today?',
    imagePath: '/planner-2027/planet-venus.png',
  },
  {
    weekday: 6,
    dayName: 'Saturday',
    themeTitle: 'Supernatural Saturday',
    planet: 'Saturn',
    planetSymbol: '♄',
    element: 'Earth',
    colors: ['Midnight Plum', 'Charcoal', 'Obsidian', 'Deep Violet'],
    metals: ['Lead (symbolic)', 'Iron'],
    herbs: ['Mullein', 'Cypress', 'Comfrey (external lore)', 'Patchouli'],
    stones: ['Obsidian', 'Smoky Quartz', 'Jet', 'Onyx'],
    intentions: ['Protection', 'Ancestors', 'Banishing', 'Discipline', 'Rest'],
    promptLabel: 'Deep Dive: Thresholds & Release',
    promptHint: 'What needs grounding, completion, or protection as the week closes?',
    imagePath: '/planner-2027/planet-saturn.png',
  },
]

const MOON_GUIDE: MoonPhaseGuideItem[] = [
  {
    key: 'new',
    name: 'New Moon',
    glyph: '🌑',
    imagePath: PLANNER_2027_ASSETS.moonPhases.new,
    energy: 'Stillness, fertile dark, fresh seed-setting.',
    bestFor: ['Planting intentions', 'Quiet journaling', 'Shadow listening', 'Rest & reset'],
    altarNote: 'Clear old ash, place a blank slip of paper beneath a single unlit or pale candle.',
  },
  {
    key: 'waxing_crescent',
    name: 'Waxing Crescent',
    glyph: '🌒',
    imagePath: PLANNER_2027_ASSETS.moonPhases.waxing_crescent,
    energy: 'First slender spark, curiosity, delicate momentum.',
    bestFor: ['Gathering tools', 'Planning steps', 'Affirmations', 'Small brave starts'],
    altarNote: 'Add a fresh sprig of rosemary or written intention beside your cup of water.',
  },
  {
    key: 'first_quarter',
    name: 'First Quarter',
    glyph: '🌓',
    imagePath: PLANNER_2027_ASSETS.moonPhases.first_quarter,
    energy: 'Decision, courage, creative friction that strengthens resolve.',
    bestFor: ['Taking action', 'Choosing a path', 'Overcoming hesitation', 'Strength charms'],
    altarNote: 'Light a burnished-clay or copper candle to anchor commitment.',
  },
  {
    key: 'waxing_gibbous',
    name: 'Waxing Gibbous',
    glyph: '🌔',
    imagePath: PLANNER_2027_ASSETS.moonPhases.waxing_gibbous,
    energy: 'Refining, polishing, patience right before bloom.',
    bestFor: ['Editing drafts', 'Fine-tuning rituals', 'Gratitude check-ins', 'Patience'],
    altarNote: 'Tend what is already growing; tidy the altar before the full moon arrives.',
  },
  {
    key: 'full',
    name: 'Full Moon',
    glyph: '🌕',
    imagePath: PLANNER_2027_ASSETS.moonPhases.full,
    energy: 'Illumination, culmination, heightened intuition and celebration.',
    bestFor: ['Charging water & tools', 'Tarot/rune spreads', 'Celebrating harvests', 'Community rites'],
    altarNote: 'Place clean stones or a covered jar of spring water on a windowsill overnight.',
  },
  {
    key: 'waning_gibbous',
    name: 'Waning Gibbous',
    glyph: '🌖',
    imagePath: PLANNER_2027_ASSETS.moonPhases.waning_gibbous,
    energy: 'Disseminating, gratitude, sharing wisdom outward.',
    bestFor: ['Giving thanks', 'Sharing notes', 'Mentorship', 'Processing insights'],
    altarNote: 'Write three blessings the full moon illuminated and tuck them into your planner.',
  },
  {
    key: 'last_quarter',
    name: 'Last Quarter',
    glyph: '🌗',
    imagePath: PLANNER_2027_ASSETS.moonPhases.last_quarter,
    energy: 'Unwinding, forgiveness, turning away from excess.',
    bestFor: ['Releasing habits', 'Decluttering', 'Clearing cords', 'Boundary resets'],
    altarNote: 'Sweep a threshold or open a window for fresh air while releasing one weight.',
  },
  {
    key: 'waning_crescent',
    name: 'Waning Crescent (Balsamic)',
    glyph: '🌘',
    imagePath: PLANNER_2027_ASSETS.moonPhases.waning_crescent,
    energy: 'Surrender, rest, dreaming, soft closure before the dark.',
    bestFor: ['Deep rest', 'Baths & tea', 'Dream recall', 'Gentle closure'],
    altarNote: 'Keep work minimal; honor silence, warm soup, and early sleep.',
  },
]

const BIRTH_FLOWERS: BirthFlowerRef[] = [
  { month: 1, monthName: 'January', primary: 'Carnation', secondary: 'Snowdrop', meaning: 'Devotion, endurance, winter hope', folkloreNote: 'Snowdrops pierce frost to promise returning warmth.', imagePath: '/planner-2027/flower-01.webp' },
  { month: 2, monthName: 'February', primary: 'Violet', secondary: 'Primrose', meaning: 'Faithfulness, protection, gentle heart', folkloreNote: 'Long carried in sachets for calm sleep and sweet dreams.', imagePath: '/planner-2027/flower-02.webp' },
  { month: 3, monthName: 'March', primary: 'Daffodil', secondary: 'Jonquil', meaning: 'Renewal, fresh start, bright clarity', folkloreNote: 'Marks the turning of the year from frost toward green light.', imagePath: '/planner-2027/flower-03.webp' },
  { month: 4, monthName: 'April', primary: 'Daisy', secondary: 'Sweet Pea', meaning: 'Innocence, truth, joyful bond', folkloreNote: 'Opens with daylight and folds quietly at dusk.', imagePath: '/planner-2027/flower-04.webp' },
  { month: 5, monthName: 'May', primary: 'Lily of the Valley', secondary: 'Hawthorn', meaning: 'Returned joy, threshold protection', folkloreNote: 'Hawthorn blossoms crown May thresholds and Beltane lore.', imagePath: '/planner-2027/flower-05.webp' },
  { month: 6, monthName: 'June', primary: 'Rose', secondary: 'Honeysuckle', meaning: 'Love, hearth sweetness, devotion', folkloreNote: 'Classic solstice ally for heart blessings and tea blends.', imagePath: '/planner-2027/flower-06.webp' },
  { month: 7, monthName: 'July', primary: 'Larkspur', secondary: 'Water Lily', meaning: 'Open heart, serenity, rebirth', folkloreNote: 'Water lilies mirror the bright July moon upon quiet ponds.', imagePath: '/planner-2027/flower-07.webp' },
  { month: 8, monthName: 'August', primary: 'Gladiolus', secondary: 'Poppy', meaning: 'Strength, remembrance, restful dreams', folkloreNote: 'Tall gladiolus stalks stand for steady midsummer integrity.', imagePath: '/planner-2027/flower-08.webp' },
  { month: 9, monthName: 'September', primary: 'Aster', secondary: 'Morning Glory', meaning: 'Starry wisdom, patience, love', folkloreNote: 'Named from the Greek for star, blooming at autumn’s gate.', imagePath: '/planner-2027/flower-09.webp' },
  { month: 10, monthName: 'October', primary: 'Marigold', secondary: 'Cosmos', meaning: 'Ancestral warmth, protective flame', folkloreNote: 'Golden petals light the path for beloved ancestors at Samhain.', imagePath: '/planner-2027/flower-10.webp' },
  { month: 11, monthName: 'November', primary: 'Chrysanthemum', secondary: 'Peony (alt)', meaning: 'Longevity, comfort, quiet joy', folkloreNote: 'Holds bright color well into chilly November mornings.', imagePath: '/planner-2027/flower-11.webp' },
  { month: 12, monthName: 'December', primary: 'Narcissus', secondary: 'Holly', meaning: 'Hope, evergreen protection, goodwill', folkloreNote: 'Holly boughs guard winter doorways through the longest night.', imagePath: '/planner-2027/flower-12.webp' },
]

const BIRTH_STONES: BirthStoneRef[] = [
  { month: 1, monthName: 'January', primary: 'Garnet', meaning: 'Protection, steadfast energy, warmth', correspondenceNote: 'Element: Earth/Fire · Planet: Mars · Grounds winter intentions.', imagePath: '/planner-2027/stone-01.webp' },
  { month: 2, monthName: 'February', primary: 'Amethyst', meaning: 'Calm, intuition, clear dreaming', correspondenceNote: 'Element: Air/Water · Planet: Jupiter/Neptune · Purple Door favorite.', imagePath: '/planner-2027/stone-02.webp' },
  { month: 3, monthName: 'March', primary: 'Aquamarine', secondary: 'Bloodstone', meaning: 'Steady voice, courage, cleansing flow', correspondenceNote: 'Element: Water · Soothes anxious speech and softens transitions.', imagePath: '/planner-2027/stone-03.webp' },
  { month: 4, monthName: 'April', primary: 'Diamond', secondary: 'Clear Quartz', meaning: 'Clarity, amplification, resolve', correspondenceNote: 'Element: Fire/All · Clear Quartz magnifies any planner intention.', imagePath: '/planner-2027/stone-04.webp' },
  { month: 5, monthName: 'May', primary: 'Emerald', meaning: 'Abundance, heart wisdom, green craft', correspondenceNote: 'Element: Earth · Planet: Venus · Honors steady blossoming.', imagePath: '/planner-2027/stone-05.webp' },
  { month: 6, monthName: 'June', primary: 'Moonstone', secondary: 'Pearl / Alexandrite', meaning: 'Intuition, lunar rhythm, poise', correspondenceNote: 'Element: Water · Planet: Moon · Aligns with cyclical living.', imagePath: '/planner-2027/stone-06.webp' },
  { month: 7, monthName: 'July', primary: 'Ruby', meaning: 'Courage, life force, devotion', correspondenceNote: 'Element: Fire · Planet: Sun · Bright midyear hearth energy.', imagePath: '/planner-2027/stone-07.webp' },
  { month: 8, monthName: 'August', primary: 'Peridot', secondary: 'Sardonyx', meaning: 'Warmth, renewal, release of heaviness', correspondenceNote: 'Element: Earth · Clears stale tension during harvest work.', imagePath: '/planner-2027/stone-08.webp' },
  { month: 9, monthName: 'September', primary: 'Sapphire', meaning: 'Discernment, truth, calm focus', correspondenceNote: 'Element: Air · Planet: Saturn · Supports study and honesty.', imagePath: '/planner-2027/stone-09.webp' },
  { month: 10, monthName: 'October', primary: 'Opal', secondary: 'Tourmaline', meaning: 'Seership, shielding, luminous intuition', correspondenceNote: 'Black Tourmaline anchors thresholds through Samhain season.', imagePath: '/planner-2027/stone-10.webp' },
  { month: 11, monthName: 'November', primary: 'Topaz', secondary: 'Citrine', meaning: 'Hearth warmth, clarity, abundance', correspondenceNote: 'Citrine carries pocket sunlight through late autumn.', imagePath: '/planner-2027/stone-11.webp' },
  { month: 12, monthName: 'December', primary: 'Turquoise', secondary: 'Tanzanite / Blue Zircon', meaning: 'Safe passage, calm breath, ancient wisdom', correspondenceNote: 'Beloved protective talisman for travel and year-end rest.', imagePath: '/planner-2027/stone-12.webp' },
]

export const PLANNER_2027_DATA: Planner2027DataBundle = {
  year: PLANNER_2027_YEAR,
  sourceVersion: 'canva-2027-DAHe4Fw4uBY-assets-v2',
  months: MONTHS_2027,
  moons: MOONS_2027,
  sabbats: SABBATS_2027,
  astroNotes: ASTRO_NOTES_2027,
  wortsOfWeek: buildWortsOfWeek(),
  dailyMajick: DAILY_MAJICK,
  moonGuide: MOON_GUIDE,
  birthFlowers: BIRTH_FLOWERS,
  birthStones: BIRTH_STONES,
  assets: PLANNER_2027_ASSETS,
}

// ---------------------------------------------------------------------------
// Date & Lookup Helpers (UTC-safe ISO YYYY-MM-DD math; zero browser-tz drift)
// ---------------------------------------------------------------------------

export function isValidPlannerDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false
  if (iso < PLANNER_2027_START_DATE || iso > PLANNER_2027_END_DATE) return false
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export function shiftPlannerDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays))
  const next = dt.toISOString().slice(0, 10)
  if (next < PLANNER_2027_START_DATE) return PLANNER_2027_START_DATE
  if (next > PLANNER_2027_END_DATE) return PLANNER_2027_END_DATE
  return next
}

export function dayNumberForDate(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  const target = Date.UTC(y, m - 1, d)
  const start = Date.UTC(2027, 0, 1)
  return Math.round((target - start) / 86_400_000) + 1
}

export function weekdayForDate(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

export function formatPlannerDate(iso: string, opts?: Intl.DateTimeFormatOptions): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    ...(opts ?? { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
  })
}

export function monthNumberForDate(iso: string): number {
  return Number(iso.slice(5, 7))
}

export function getMonthMeta(month: number): PlannerMonthMeta {
  return PLANNER_2027_DATA.months[Math.max(0, Math.min(11, month - 1))]
}

export function getWeekdayCorrespondence(iso: string): WeekdayCorrespondence {
  return PLANNER_2027_DATA.dailyMajick[weekdayForDate(iso)]
}

export function getWortForDate(iso: string): PlannerWortOfWeek {
  return (
    PLANNER_2027_DATA.wortsOfWeek.find(w => iso >= w.startDate && iso <= w.endDate) ??
    PLANNER_2027_DATA.wortsOfWeek[0]
  )
}

export function getMoonsForMonth(month: number): PlannerMoonEvent[] {
  const prefix = `2027-${String(month).padStart(2, '0')}-`
  return PLANNER_2027_DATA.moons.filter(e => e.date.startsWith(prefix))
}

export function getSabbatsForMonth(month: number): PlannerSabbatEvent[] {
  const prefix = `2027-${String(month).padStart(2, '0')}-`
  return PLANNER_2027_DATA.sabbats.filter(e => e.date.startsWith(prefix))
}

export function getAstroNotesForMonth(month: number): PlannerAstroNote[] {
  const start = `2027-${String(month).padStart(2, '0')}-01`
  const end = `2027-${String(month).padStart(2, '0')}-31`
  return PLANNER_2027_DATA.astroNotes.filter(n => {
    const nEnd = n.endDate ?? n.date
    return n.date <= end && nEnd >= start
  })
}

export function getEventsForDate(iso: string): {
  moons: PlannerMoonEvent[]
  sabbats: PlannerSabbatEvent[]
  astro: PlannerAstroNote[]
} {
  return {
    moons: PLANNER_2027_DATA.moons.filter(m => m.date === iso),
    sabbats: PLANNER_2027_DATA.sabbats.filter(s => s.date === iso),
    astro: PLANNER_2027_DATA.astroNotes.filter(a => a.date === iso || (a.endDate && iso >= a.date && iso <= a.endDate)),
  }
}

export function getDaysInRange(startIso: string, endIso: string): string[] {
  const days: string[] = []
  let cur = startIso
  while (cur <= endIso && days.length < 367) {
    days.push(cur)
    const next = shiftPlannerDate(cur, 1)
    if (next === cur) break
    cur = next
  }
  return days
}

export function defaultPlannerDateForToday(): string {
  // Use America/Detroit local date; clamp to 2027-01-01..2028-01-01
  const now = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Detroit' })
  if (now < PLANNER_2027_START_DATE) return PLANNER_2027_START_DATE
  if (now > PLANNER_2027_END_DATE) return PLANNER_2027_END_DATE
  return now
}
