#!/usr/bin/env node
// Repeatable generator for all 16 Guild Education & Progression tracks.
// Outputs:
//   1) data/community/guild-curriculum.json (for app fallback, demo mode & content tests)
//   2) supabase/migrations/20261219190100_seed_guild_progression_16_guilds.sql (idempotent SQL seed)
// Strictly community-side only. Never touches wedding tables.

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const pdEntries = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/community/purple-door/entries.json'), 'utf8')).entries
const pdZines = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/community/purple-door/zines.json'), 'utf8')).issues

const validEntryIds = new Set(pdEntries.map(e => e.id))
const validZineIds = new Set(pdZines.map(z => z.id))

function stableUuid(key) {
  const h = crypto.createHash('sha256').update('purple-door-guild-v1:' + key).digest('hex')
  return [
    h.slice(0, 8),
    h.slice(8, 12),
    '4' + h.slice(13, 16),
    ((parseInt(h.slice(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, '0') + h.slice(18, 20),
    h.slice(20, 32),
  ].join('-')
}

function sqlStr(val) {
  if (val === null || val === undefined) return 'null'
  return "'" + String(val).replace(/'/g, "''") + "'"
}

function sqlTextArr(arr) {
  if (!arr || !arr.length) return "'{}'::text[]"
  return 'array[' + arr.map(sqlStr).join(',') + ']::text[]'
}

const STANDARD_TIERS = (guildId, notes = {}) => [
  {
    tierLevel: 0,
    name: notes.t0Name || 'Seeker',
    description: notes.t0Desc || 'Orientation & 28-day "one full cycle" commitment (automatic on joining; open to all).',
    requiresLeaderSignoff: false,
  },
  {
    tierLevel: 1,
    name: notes.t1Name || 'Apprentice',
    description: notes.t1Desc || 'Self-paced Compendium study, reflections, and knowledge or safety check.',
    requiresLeaderSignoff: false,
  },
  {
    tierLevel: 2,
    name: notes.t2Name || 'Journeyman (Guild Leader)',
    description: notes.t2Desc || 'Deeper craft study plus 1–2 practical guild contributions, confirmed by an existing Guild Leader or the Elder Guild.',
    requiresLeaderSignoff: true,
  },
  {
    tierLevel: 3,
    name: notes.t3Name || 'Master',
    description: notes.t3Desc || 'Teaching, mentoring, and community stewardship, signed off by the Elder Guild or Gussy & Grymm.',
    requiresLeaderSignoff: true,
  },
]

const GUILDS = [
  {
    guildId: 'guilds-herbalist-guild',
    name: 'Herbalist Guild',
    pilot: true,
    specialStructure: 'safety_required',
    structureNote: 'Includes a required Toxic-Plant Safety Check grounded in all 70 Compendium toxic/baneful warnings before preparation lessons. Open access: nothing in the Compendium is ever locked.',
    tiers: STANDARD_TIERS('guilds-herbalist-guild', {
      t1Desc: '4–6 self-paced Compendium lessons + required Toxic-Plant Safety Check (70 toxic warnings) before preparation lessons.',
    }),
    tracks: [
      {
        tierLevel: 0,
        title: 'Seeker — One Full Cycle With the Green World',
        summary: 'Orientation to the Herbalist Guild, ethical harvesting, and a 28-day lunar plant journal.',
        lessons: [
          {
            slug: 'orientation',
            title: 'Herbalist Orientation & Open-Access Ethics',
            bodyMd: 'Welcome to the Herbalist Guild. Our craft honors both practical botany and traditional correspondence. Remember the Purple Door open-access rule: every plant profile in the Compendium is freely readable at any rank. Ranks simply mark study, safety readiness, and mentorship.',
            codexEntryIds: ['plant--acorn', 'plant--agrimony', 'plant--angelica'],
            ezineArticleIds: ['zine--may-june-2026'],
            reflectionPrompt: 'Which three plants grow within walking distance of your home, and what drew you to the Herbalist Guild?',
          },
          {
            slug: '28-day-cycle',
            title: 'The 28-Day Plant Observation Cycle',
            bodyMd: 'Choose one culinary or garden herb you can safely observe for one full lunar cycle (28 days). Note its scent, leaf texture, weather response, and correspondence entries in your Book of Shadows.',
            codexEntryIds: ['plant--aloe', 'plant--alder', 'sabbat--beltane'],
            ezineArticleIds: [],
            reflectionPrompt: 'What subtle change did you notice in your chosen plant across the waxing and waning moon?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Apprentice — Safety First & Worts Foundations',
        summary: 'Master toxic-plant safety (all 70 Compendium toxic warnings) before moving into infusions, salves, and correspondences.',
        lessons: [
          {
            slug: 'toxic-plant-safety-check',
            title: 'Required Toxic-Plant Safety Check (70 Baneful Warnings)',
            bodyMd: 'Before preparing any tea, oil, incense, or salve, every Herbalist Apprentice must review the 70 toxic/baneful plants in the Compendium. Baneful worts such as Belladonna, Autumn Crocus, Angel’s Trumpet, Bittersweet Nightshade, Castor Bean, and Death Camas are lore and identification only — NEVER ingest, burn indoors, or handle without precautions. Always check pet safety around cats and dogs.',
            codexEntryIds: ['plant--belladonna', 'plant--autumn-crocus', 'plant--angels-trumpet', 'plant--bittersweet-nightshade', 'plant--castor-bean', 'plant--death-camas'],
            ezineArticleIds: [],
            reflectionPrompt: 'Name two toxic look-alikes or baneful plants in your region and explain how you keep your workspace safe for people and pets.',
            isSafetyCheck: true,
            quiz: [
              {
                question: 'How does the Purple Door Compendium treat plants flagged "Toxic · do not ingest" (such as Belladonna, Autumn Crocus, and Angel’s Trumpet)?',
                choices: ['Safe in small home teas if dried first', 'Lore and identification only — never ingest or burn indoors', 'Safe for topical salves without gloves', 'Only hazardous to pets, not humans'],
                correctIndex: 1,
                explanation: 'All 70 toxic/baneful entries are strictly for folklore, history, and safe identification — never ingest or burn.',
              },
              {
                question: 'Which of these plants is a deadly toxic species flagged in the Baneful Worts shelf?',
                choices: ['Castor Bean (Ricinus communis)', 'Garden Rosemary', 'Chamomile', 'Lemon Balm'],
                correctIndex: 0,
                explanation: 'Castor Bean contains ricin and is flagged as toxic/baneful.',
              },
              {
                question: 'Before burning any dried herb as smoke cleansing in a home with cats or dogs, what should you check?',
                choices: ['Only whether the smoke smells pleasant', 'Pet toxicity, ventilation, and whether a smoke-free alternative is safer', 'Nothing — smoke never affects pets', 'Only the moon phase'],
                correctIndex: 1,
                explanation: 'Many herbs, essential oils, and heavy smoke irritate or poison pets; always verify pet safety and ventilate.',
              },
              {
                question: 'If you are only 85% sure of a wild plant’s identification, what is the Herbalist Guild rule?',
                choices: ['Taste a tiny piece of leaf to confirm', 'Use it only in bath water', 'Do not harvest or use it — require 100% positive ID from multiple trusted sources', 'Rely solely on a phone camera app'],
                correctIndex: 2,
                explanation: 'Never ingest or apply an unverified plant; camera apps frequently misidentify toxic look-alikes.',
              },
              {
                question: 'True or false: Culinary herbs like Agrimony or Angelica still require checking for personal allergies and medication interactions.',
                choices: ['True — always check personal allergies, pregnancy, and medication interactions', 'False — any culinary herb is universally safe for everyone'],
                correctIndex: 0,
                explanation: 'Even non-toxic herbs can interact with medications or trigger allergies; herbal craft never replaces medical care.',
              },
            ],
          },
          {
            slug: 'worts-profiles-study',
            title: 'Reading Worts Profiles & Plant Correspondences',
            bodyMd: 'Explore how the Compendium pairs botanical identity, folklore, planetary/elemental associations, and practical preparation notes. Practice comparing three plants that share an intention such as Protection or Calm.',
            codexEntryIds: ['plant--agrimony', 'plant--allspice', 'plant--amaranth'],
            ezineArticleIds: ['zine--jan-feb-2026'],
            reflectionPrompt: 'Pick one intention (e.g., protection, rest, clarity) and compare how three Compendium plants approach it differently.',
          },
          {
            slug: 'drying-and-storing',
            title: 'Harvesting, Drying & Labeling Your Apothecary',
            bodyMd: 'Learn clean air-drying, light-protected jar storage, and mandatory labeling (common name, botanical name, harvest date, source, and safety note).',
            codexEntryIds: ['plant--almond', 'plant--angelica', 'tool--altar'],
            ezineArticleIds: [],
            reflectionPrompt: 'Write out a complete apothecary jar label for one safe herb you already keep at home.',
          },
          {
            slug: 'gentle-preparations',
            title: 'Gentle Kitchen-Safe Infusions & Charm Sachets',
            bodyMd: 'After passing the Toxic-Plant Safety Check, practice non-toxic herbal charm bags, simmer pots, and culinary infusions with clear intention and gratitude.',
            codexEntryIds: ['plant--allspice', 'plant--acorn', 'plant--aloe'],
            ezineArticleIds: ['zine--samhain-2025'],
            reflectionPrompt: 'Describe a simple, flame-safe or kitchen-safe herbal working you crafted and how you recorded it in your Book of Shadows.',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Journeyman (Guild Leader) — Materia Medica & Community Contribution',
        summary: 'Deepen regional herbal study and contribute a verified piece to the Weekly Wheel, eZine, or community gathering.',
        lessons: [
          {
            slug: 'regional-materia-medica',
            title: 'Building a Personal Regional Materia Medica',
            bodyMd: 'Document 12 safe local plants across all four seasons with botanical names, habitat, folklore, and ethical harvesting limits.',
            codexEntryIds: ['plant--alder', 'plant--agrimony', 'forager--bioregion-great-lakes-and-midwest'],
            ezineArticleIds: ['zine--may-june-2026'],
            reflectionPrompt: 'Which seasonal plant in your region deserves more community stewardship, and why?',
          },
          {
            slug: 'guild-contribution',
            title: 'Practical Herbalist Guild Contribution',
            bodyMd: 'Submit 1–2 practical contributions: a Weekly Wheel plant feature, a Purple Door eZine article, or helping lead a seasonal herb-craft table at a gathering.',
            codexEntryIds: ['plant--angelica', 'sabbat--litha'],
            ezineArticleIds: ['zine--may-june-2026'],
            reflectionPrompt: 'Outline the herbal topic you plan to share with the community and what safety notes it must include.',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Teaching, Mentoring & Apothecary Stewardship',
        summary: 'Mentor Seekers and Apprentices, review safety accuracy, and steward Herbalist Guild classes with Elder Council sign-off.',
        lessons: [
          {
            slug: 'stewardship-mentorship',
            title: 'Mentoring New Herbalists & Leading Seasonal Classes',
            bodyMd: 'Masters model humility, safety-first verification, and warm mentorship. Lead a workshop or mentor an Apprentice through their first full seasonal cycle, signed off by the Elder Guild or Gussy & Grymm.',
            codexEntryIds: ['elder--mentoring-seekers-and-apprentices-with-humility', 'plant--acorn'],
            ezineArticleIds: [],
            reflectionPrompt: 'What is the most important habit you want every new Herbalist Seeker to learn from your mentorship?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-alchemist-guild',
    name: 'Alchemist Guild',
    pilot: true,
    specialStructure: 'standard',
    structureNote: 'Pilot Guild #2 — Crystals, minerals, energetic transformation, and mineral safety.',
    tiers: STANDARD_TIERS('guilds-alchemist-guild'),
    tracks: [
      {
        tierLevel: 0,
        title: 'Seeker — Mineral Foundations & 28-Day Stone Study',
        summary: 'Orientation to the 94 Majickal Minerals in the Compendium and a 28-day observation cycle with one stone.',
        lessons: [
          {
            slug: 'orientation',
            title: 'Alchemist Guild Orientation & Transformation Craft',
            bodyMd: 'Alchemy at The Purple Door bridges practical mineralogy, crystal correspondence, and personal transformation. Explore the 94 Majickal Minerals shelf freely at any rank.',
            codexEntryIds: ['crystal--agate', 'crystal--amethyst', 'crystal--amazonite'],
            ezineArticleIds: ['zine--jan-feb-2026'],
            reflectionPrompt: 'What drew you to mineral and alchemical work, and what stone feels most familiar to you right now?',
          },
          {
            slug: '28-day-cycle',
            title: 'One Full Cycle With a Single Stone',
            bodyMd: 'Work with one accessible mineral (such as Quartz, Agate, or Amethyst) across a 28-day lunar cycle, recording observations in your Book of Shadows.',
            codexEntryIds: ['crystal--amethyst', 'crystal--aquamarine', 'sabbat--ostara'],
            ezineArticleIds: [],
            reflectionPrompt: 'How did your perception of your chosen stone shift across 28 days of mindful attention?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Apprentice — Mineral Safety, Ethics & Correspondences',
        summary: 'Learn water-safe vs toxic minerals, ethical crystal sourcing, and structured correspondence work.',
        lessons: [
          {
            slug: 'mineral-safety',
            title: 'Crystal & Mineral Safety (Water, Sun & Toxicity)',
            bodyMd: 'Never place unknown or copper/lead/sulfur minerals directly in drinking water. Learn which stones dissolve in water, fade in sunlight, or require hand-washing after handling.',
            codexEntryIds: ['healer--crystal-safety-water-safe-sun-safe-and-toxic-minerals', 'crystal--apatite', 'crystal--angelite'],
            ezineArticleIds: [],
            reflectionPrompt: 'Which stones in your collection should never be submerged in water or left in direct sun?',
            quiz: [
              {
                question: 'Which practice is ALWAYS safest when making a crystal-charged elixir?',
                choices: ['Drop any raw stone directly into boiling tea', 'Use the indirect method (stone placed outside a sealed glass vessel)', 'Crush the mineral into powder', 'Soak copper-bearing stones overnight in vinegar'],
                correctIndex: 1,
                explanation: 'The indirect method avoids heavy metals, toxic inclusions, and water-soluble minerals leaching into water.',
              },
              {
                question: 'Why do Alchemists check Mohs hardness and mineral composition before cleansing with salt water?',
                choices: ['Salt water can pit, dissolve, or corrode soft and porous minerals', 'Salt water makes stones heavier', 'It only matters on a full moon', 'Hardness does not affect water exposure'],
                correctIndex: 0,
                explanation: 'Soft, porous, and iron/copper-bearing minerals can be damaged or corroded by salt and water.',
              },
            ],
          },
          {
            slug: 'ethical-sourcing',
            title: 'Ethical Sourcing & Honoring the Earth',
            bodyMd: 'Explore transparent sourcing, secondhand/found stones, and honoring geological origins without extractive waste.',
            codexEntryIds: ['eco--ethical-crystal-and-mineral-sourcing-awareness', 'crystal--apache-tear', 'crystal--apophyllite'],
            ezineArticleIds: ['zine--may-june-2026'],
            reflectionPrompt: 'How can you verify or improve the ethical sourcing of the stones and tools on your altar?',
          },
          {
            slug: 'sacred-geometry-grids',
            title: 'Sacred Geometry & Simple Crystal Grids',
            bodyMd: 'Combine mineral correspondences, color magic, and intentional layout for focused, grounded workings.',
            codexEntryIds: ['healer--crystal-grids-and-sacred-geometry', 'crystal--amethyst', 'color--blue'],
            ezineArticleIds: [],
            reflectionPrompt: 'Sketch or describe a 5-stone grid for a practical intention and explain why you chose each mineral.',
          },
          {
            slug: 'color-and-elemental-alchemy',
            title: 'Color, Element & Planetary Alchemical Pairings',
            bodyMd: 'Pair minerals with color correspondences and lunar timing for balanced daily practice.',
            codexEntryIds: ['color--black', 'color--blue', 'crystal--agate'],
            ezineArticleIds: ['zine--samhain-2025'],
            reflectionPrompt: 'Which elemental pairing feels most stabilizing in your own practice?',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Journeyman (Guild Leader) — Applied Alchemy & Guild Service',
        summary: 'Lead mineral study circles and contribute original alchemical guides to the community.',
        lessons: [
          {
            slug: 'deep-mineralogy',
            title: 'Comparative Mineralogy & Folklore Research',
            bodyMd: 'Compare geological formation (igneous, sedimentary, metamorphic) alongside historical stone folklore across at least six Compendium minerals.',
            codexEntryIds: ['crystal--agate', 'crystal--amazonite', 'crystal--aquamarine'],
            ezineArticleIds: ['zine--jan-feb-2026'],
            reflectionPrompt: 'How does knowing how a mineral physically formed deepen its symbolic meaning for you?',
          },
          {
            slug: 'guild-contribution',
            title: 'Alchemist Guild Contribution',
            bodyMd: 'Contribute a Weekly Wheel stone spotlight, an eZine piece on alchemy/minerals, or assist with a community workshop.',
            codexEntryIds: ['healer--crystal-healing-foundations', 'crystal--apophyllite'],
            ezineArticleIds: [],
            reflectionPrompt: 'Describe the Alchemist contribution you are submitting for Guild Leader / Elder review.',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Teaching & Stewardship of the Alchemist Guild',
        summary: 'Teach classes, mentor Apprentices, and uphold safety and ethical sourcing standards.',
        lessons: [
          {
            slug: 'master-stewardship',
            title: 'Mentoring & Teaching Alchemical Craft',
            bodyMd: 'Guide newer members through safe mineral practice and ethical stewardship, confirmed by the Elder Guild or Gussy & Grymm.',
            codexEntryIds: ['elder--mentoring-seekers-and-apprentices-with-humility', 'crystal--amethyst'],
            ezineArticleIds: [],
            reflectionPrompt: 'How will you support Apprentices in balancing wonder with grounded mineral safety?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-lore-guild',
    name: 'Lore Guild',
    pilot: true,
    specialStructure: 'standard',
    structureNote: 'Pilot Guild #3 — Mythology, 102 Deities with Cultural Care Notices, folklore, and historical literacy.',
    tiers: STANDARD_TIERS('guilds-lore-guild'),
    tracks: [
      {
        tierLevel: 0,
        title: 'Seeker — Listening to Myth & 28-Day Folklore Study',
        summary: 'Orientation to mythology, cultural-care ethics, and a 28-day folklore reading cycle.',
        lessons: [
          {
            slug: 'orientation',
            title: 'Lore Guild Orientation & "Learned, Not Taken"',
            bodyMd: 'The Lore Guild studies world mythologies, deities, and folklore with respect and historical honesty. Every deity from a living or closed tradition carries a Cultural Care Notice: here to be learned, not taken.',
            codexEntryIds: ['deity--amaterasu', 'deity--anubis', 'deity--artemis'],
            ezineArticleIds: ['zine--samhain-2025'],
            reflectionPrompt: 'What does "learned, not taken" mean in your own study of myth and sacred stories?',
          },
          {
            slug: '28-day-cycle',
            title: '28-Day Folklore & Vocabulary Cycle',
            bodyMd: 'Read one Compendium myth, deity, or Common Term entry each day for 28 days, keeping brief source notes in your Book of Shadows.',
            codexEntryIds: ['term--animism', 'term--amulet', 'sabbat--samhain'],
            ezineArticleIds: [],
            reflectionPrompt: 'Which motif or archetype surfaced repeatedly across your 28-day reading cycle?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Apprentice — Cultural Care, Primary Sources & Comparative Myth',
        summary: 'Distinguish primary folklore from modern invention, honor cultural boundaries, and study the Wheel of the Year.',
        lessons: [
          {
            slug: 'cultural-care-ethics',
            title: 'Cultural Care & Closed-Practice Literacy',
            bodyMd: 'Study why certain traditions require initiation or living community lineage, and how respectful historical education differs from appropriation.',
            codexEntryIds: ['deity--ah-puch', 'deity--amaterasu', 'deity--anu'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do you verify whether a practice is open, lineage-specific, or culturally closed before adapting it?',
            quiz: [
              {
                question: 'What is the Purple Door rule for deities and practices carrying a Cultural Care Notice?',
                choices: ['Freely remix them into any personal ritual', 'Learned, not taken — study respectfully without claiming closed initiatory practices', 'Avoid ever reading about them', 'Only use them during full moons'],
                correctIndex: 1,
                explanation: 'Education and respect are encouraged; closed practices are honored by learning without appropriating.',
              },
              {
                question: 'When researching historical folklore, why are dated primary sources and museum/university archives preferred over unsourced social media posts?',
                choices: ['Primary sources preserve regional context, dates, and real human history', 'Social media posts are always shorter', 'Archives never contain contradictions', 'Folklore has no regional variation'],
                correctIndex: 0,
                explanation: 'Primary sources anchor folklore in real time, place, and culture instead of modern internet myths.',
              },
            ],
          },
          {
            slug: 'wheel-of-the-year-lore',
            title: 'Seasonal Folklore & the Wheel of the Year',
            bodyMd: 'Trace how agricultural calendars, solstices, equinoxes, and regional folk customs shaped the eight Sabbats.',
            codexEntryIds: ['sabbat--imbolc', 'sabbat--beltane', 'sabbat--lammas', 'sabbat--yule'],
            ezineArticleIds: ['zine--may-june-2026'],
            reflectionPrompt: 'Which Sabbat’s historical folk customs surprised you most when you looked past modern summaries?',
          },
          {
            slug: 'pantheon-comparison',
            title: 'Reading Deities in Historical Context',
            bodyMd: 'Compare three deities from distinct regions (e.g., Greek, Egyptian, Japanese, Celtic), noting geography, era, and local worship.',
            codexEntryIds: ['deity--aphrodite', 'deity--anubis', 'deity--apollo-apollon'],
            ezineArticleIds: [],
            reflectionPrompt: 'How did local landscape and climate shape the stories told about one deity you studied?',
          },
          {
            slug: 'folk-terms-and-symbols',
            title: 'Craft Vocabulary & Symbolic Literacy',
            bodyMd: 'Explore the origins of core craft terms and symbols in the Common Terms shelf.',
            codexEntryIds: ['term--amulet', 'term--animism', 'term--anoint'],
            ezineArticleIds: [],
            reflectionPrompt: 'Choose one craft term whose historical root shifted how you use it today.',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Journeyman (Guild Leader) — Storytelling & Folklore Contribution',
        summary: 'Research a sourced folklore feature for Folklore Friday or the Purple Door eZine.',
        lessons: [
          {
            slug: 'sourced-storytelling',
            title: 'Sourced Storytelling & Folklore Friday',
            bodyMd: 'Craft a well-cited folklore essay or storytelling piece with at least two independent historical or folkloric references.',
            codexEntryIds: ['deity--artemis', 'deity--ares'],
            ezineArticleIds: ['zine--samhain-2025'],
            reflectionPrompt: 'Summarize your folklore piece and list the primary or archival sources behind it.',
          },
          {
            slug: 'guild-contribution',
            title: 'Lore Guild Contribution',
            bodyMd: 'Submit a Weekly Wheel Folklore Friday feature, eZine myth essay, or host a community lore discussion.',
            codexEntryIds: ['sabbat--mabon', 'sabbat--samhain'],
            ezineArticleIds: [],
            reflectionPrompt: 'What community learning need does your Lore Guild contribution address?',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Archival Stewardship & Mentorship',
        summary: 'Mentor researchers, review cultural-care accuracy, and teach lore workshops.',
        lessons: [
          {
            slug: 'master-archivist',
            title: 'Stewarding Community Lore & Mentorship',
            bodyMd: 'Guide Lore Apprentices in ethical research and source verification, confirmed by the Elder Guild or Gussy & Grymm.',
            codexEntryIds: ['elder--archiving-recipes-stories-and-lessons-for-future-members', 'deity--amaterasu'],
            ezineArticleIds: [],
            reflectionPrompt: 'What archival standard matters most to preserve for future Purple Door members?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-astrology-guild',
    name: 'Astrology Guild',
    pilot: true,
    specialStructure: 'standard',
    structureNote: 'Pilot Guild #4 — 44 Astrology Guild Compendium entries, Zodiac, Lunar Cycles, and Today’s Sky.',
    tiers: STANDARD_TIERS('guilds-astrology-guild'),
    tracks: [
      {
        tierLevel: 0,
        title: 'Seeker — Watching One Full Lunar Cycle',
        summary: 'Orientation to the 12 signs, 12 houses, and tracking the moon for 28 days using Today’s Sky.',
        lessons: [
          {
            slug: 'orientation',
            title: 'Astrology Guild Orientation & Sky Watching',
            bodyMd: 'Begin by noticing the real sky above you alongside symbolic astrology. Use Today’s Sky and the 44 Astrology Guild Compendium entries freely.',
            codexEntryIds: ['zodiac--aries', 'zodiac--cancer', 'moon--cold-moon'],
            ezineArticleIds: ['zine--jan-feb-2026'],
            reflectionPrompt: 'When did you last step outside to actually spot the moon phase in the sky, and what did you notice?',
          },
          {
            slug: '28-day-cycle',
            title: '28-Day Lunar & Mood/Energy Journal',
            bodyMd: 'Track the moon from New to Full and back again in your Book of Shadows (auto-stamped with moon phase and illumination).',
            codexEntryIds: ['moon--new-cold-moon', 'moon--beaver-moon', 'moon--buck-moon'],
            ezineArticleIds: [],
            reflectionPrompt: 'Which phase of the lunar cycle felt most energizing, and which asked for rest?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Apprentice — Signs, Houses & Aspects',
        summary: 'Build fluency with the 12 Houses, Zodiac elements/modalities, and grounded chart interpretation.',
        lessons: [
          {
            slug: 'houses-1-to-6',
            title: 'The Personal Houses (1st through 6th)',
            bodyMd: 'Explore the 1st through 6th Houses: identity, resources, communication, roots, creativity, and daily craft.',
            codexEntryIds: ['astrology--1st-house-house-of-self', 'astrology--2nd-house-house-of-values-and-possessions', 'astrology--3rd-house-house-of-communication', 'astrology--4th-house-house-of-home-and-roots'],
            ezineArticleIds: [],
            reflectionPrompt: 'Which of the personal houses feels loudest in your life this season?',
            quiz: [
              {
                question: 'In traditional house meanings, which house governs home, family roots, and ancestral foundation?',
                choices: ['1st House', '4th House', '10th House', '11th House'],
                correctIndex: 1,
                explanation: 'The 4th House represents home, roots, and ancestral foundations.',
              },
              {
                question: 'What is the Purple Door ethics stance on astrological readings?',
                choices: ['Fatalistic predictions with no free will', 'Reflective, empowering guidance — never replacing medical, legal, or financial advice', 'Guaranteeing lottery numbers', 'Gatekeeping readings behind rank'],
                correctIndex: 1,
                explanation: 'Astrology is a reflective tool for self-understanding and timing, never fatalistic or medical/legal advice.',
              },
            ],
          },
          {
            slug: 'houses-7-to-12',
            title: 'The Relational & Collective Houses (7th through 12th)',
            bodyMd: 'Study partnerships, vocation, community (11th House), and the unseen/dream realm (12th House).',
            codexEntryIds: ['astrology--10th-house-house-of-career-and-public-life', 'astrology--11th-house-house-of-community-and-hopes', 'astrology--12th-house-house-of-the-unconscious-and-hidden-things'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do the 10th, 11th, and 12th houses balance public service with quiet inner rest?',
          },
          {
            slug: 'zodiac-elements',
            title: 'Zodiac Elements, Modalities & Seasonal Arcs',
            bodyMd: 'Connect Fire, Earth, Air, and Water signs with the turning seasons of the Wheel of the Year.',
            codexEntryIds: ['zodiac--aquarius', 'zodiac--aries', 'zodiac--cancer'],
            ezineArticleIds: ['zine--may-june-2026'],
            reflectionPrompt: 'How do Cardinal, Fixed, and Mutable energies show up in how you start and finish projects?',
          },
          {
            slug: 'lunar-timing',
            title: 'Practical Lunar Timing for Daily Practice',
            bodyMd: 'Pair waxing, full, waning, and dark moons with realistic, low-pressure intentions.',
            codexEntryIds: ['moon--new-beaver-moon', 'moon--beaver-moon', 'astrology--5th-house-house-of-creativity-and-pleasure'],
            ezineArticleIds: [],
            reflectionPrompt: 'Design one simple New Moon intention and one Waning Moon release ritual you can actually keep.',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Journeyman (Guild Leader) — Chart Synthesis & Community Sky Notes',
        summary: 'Synthesize whole-chart themes and contribute seasonal sky notes to the community.',
        lessons: [
          {
            slug: 'sky-synthesis',
            title: 'Synthesizing Transits & Seasonal Sky Notes',
            bodyMd: 'Practice writing clear, non-fatalistic lunar and seasonal sky guides for fellow community members.',
            codexEntryIds: ['astrology--11th-house-house-of-community-and-hopes', 'moon--cold-moon'],
            ezineArticleIds: ['zine--jan-feb-2026'],
            reflectionPrompt: 'Draft a short, encouraging Full Moon note for the community.',
          },
          {
            slug: 'guild-contribution',
            title: 'Astrology Guild Contribution',
            bodyMd: 'Contribute a Weekly Wheel sky note, eZine astrology column, or help facilitate a moon circle.',
            codexEntryIds: ['zodiac--aquarius', 'sabbat--yule'],
            ezineArticleIds: [],
            reflectionPrompt: 'What contribution are you submitting for Guild Leader / Elder review?',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Teaching & Ethical Chart Mentorship',
        summary: 'Teach astrology workshops and mentor Apprentices in compassionate chart literacy.',
        lessons: [
          {
            slug: 'master-mentorship',
            title: 'Teaching Astrology With Humility & Care',
            bodyMd: 'Lead community study sessions and mentor Apprentices, signed off by the Elder Guild or Gussy & Grymm.',
            codexEntryIds: ['elder--mentoring-seekers-and-apprentices-with-humility', 'astrology--12th-house-house-of-the-unconscious-and-hidden-things'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do you help beginners move past pop-sun-sign stereotypes into thoughtful reflection?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-divination-guild',
    name: 'Divination Guild',
    pilot: false,
    specialStructure: 'standard',
    structureNote: '132 Divination Compendium entries (78 Tarot, 24 Elder Futhark Runes, Ogham) + interactive Tarot & Rune Draw.',
    tiers: STANDARD_TIERS('guilds-divination-guild', {
      t3Name: 'Master (Accredited Reader)',
    }),
    tracks: [
      {
        tierLevel: 0,
        title: 'Seeker — 28 Days of Daily Draws',
        summary: 'Orientation to ethical divination and 28 daily draws logged in your Book of Shadows.',
        lessons: [
          {
            slug: 'orientation',
            title: 'Divination Orientation & Ethical Boundaries',
            bodyMd: 'Divination is a mirror for clarity, not a tool for fear or control. Explore Tarot, Runes, and Ogham freely using the Compendium and the Tarot & Rune Draw table.',
            codexEntryIds: ['divination--ace-of-cups', 'divination--ansuz', 'divination--beith-birch'],
            ezineArticleIds: ['zine--samhain-2025'],
            reflectionPrompt: 'Which divination system calls to you first, and what ethical boundary matters most to you?',
          },
          {
            slug: '28-day-cycle',
            title: '28-Day Single-Card or Single-Rune Journal',
            bodyMd: 'Pull one card or rune each day for 28 days, noting your first impression before reading the Compendium entry.',
            codexEntryIds: ['divination--ace-of-wands', 'divination--algiz'],
            ezineArticleIds: [],
            reflectionPrompt: 'Which card or rune appeared more than once during your 28-day cycle, and what pattern did it highlight?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Apprentice — Tarot Structure, Runes & Reading Ethics',
        summary: 'Study the four Tarot suits, Elder Futhark Runes, Ogham, and consent-based reading ethics.',
        lessons: [
          {
            slug: 'tarot-aces-and-suits',
            title: 'The Four Suits & Elemental Foundations of Tarot',
            bodyMd: 'Compare Cups (Water), Wands (Fire), Swords (Air), and Pentacles (Earth) through the four Aces.',
            codexEntryIds: ['divination--ace-of-cups', 'divination--ace-of-wands', 'divination--ace-of-swords', 'divination--ace-of-pentacles'],
            ezineArticleIds: [],
            reflectionPrompt: 'Which suit feels easiest for you to read, and which challenges you to look closer?',
            quiz: [
              {
                question: 'When reading for another person at a Purple Door gathering, what must ALWAYS come first?',
                choices: ['Predicting exact death dates', 'Clear consent, empowering framing, and never giving medical/legal diagnoses', 'Reading someone’s private life without asking', 'Guaranteeing a specific future outcome'],
                correctIndex: 1,
                explanation: 'Ethical readers always obtain consent, frame readings constructively, and avoid medical/legal/fatalistic claims.',
              },
              {
                question: 'Which Elder Futhark rune is traditionally associated with protection and sanctuary?',
                choices: ['Algiz', 'Ace of Cups', 'Beith', 'Ailm'],
                correctIndex: 0,
                explanation: 'Algiz is an Elder Futhark rune traditionally linked with protection and alertness.',
              },
            ],
          },
          {
            slug: 'elder-futhark-foundations',
            title: 'Elder Futhark Runes & Cast Etiquette',
            bodyMd: 'Learn the structure of the three Aettir and practice simple one-rune and three-rune (Norns) casts.',
            codexEntryIds: ['divination--algiz', 'divination--ansuz'],
            ezineArticleIds: [],
            reflectionPrompt: 'How does reading a rune cast feel different from reading pictorial Tarot imagery?',
          },
          {
            slug: 'ogham-introduction',
            title: 'Ogham Fews & Tree-Lore Divination',
            bodyMd: 'Explore the Irish Ogham tree alphabet and its links to the Druid Tree Calendar.',
            codexEntryIds: ['divination--beith-birch', 'divination--ailm-pine', 'tree-calendar--birch'],
            ezineArticleIds: [],
            reflectionPrompt: 'Which Ogham tree resonates with your current season of life?',
          },
          {
            slug: 'framing-good-questions',
            title: 'Asking Open, Actionable Questions',
            bodyMd: 'Shift from anxious yes/no questions ("Will X happen?") to grounded agency questions ("What supports me right now?").',
            codexEntryIds: ['divination--ace-of-swords', 'divination--ace-of-pentacles'],
            ezineArticleIds: [],
            reflectionPrompt: 'Rewrite two yes/no questions into open, empowering spread questions.',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Journeyman (Guild Leader) — Practice Readings & Guild Service',
        summary: 'Practice peer readings with consent and contribute spreads or articles to the community.',
        lessons: [
          {
            slug: 'reading-for-others',
            title: 'Holding Space During Peer Readings',
            bodyMd: 'Practice grounding before and after readings, giving honest yet compassionate feedback, and closing sessions cleanly.',
            codexEntryIds: ['healer--consent-and-trauma-informed-space-holding', 'divination--ace-of-cups'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do you ground yourself and protect a querent’s autonomy during a heavy spread?',
          },
          {
            slug: 'guild-contribution',
            title: 'Divination Guild Contribution',
            bodyMd: 'Share an original seasonal spread, Weekly Wheel draw reflection, or volunteer at a practice reading circle.',
            codexEntryIds: ['divination--ace-of-wands', 'sabbat--samhain'],
            ezineArticleIds: ['zine--samhain-2025'],
            reflectionPrompt: 'Describe the spread or community contribution you are submitting.',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Gussy & Grymm Accredited Reader & Mentor',
        summary: 'Teach divination ethics, mentor Apprentices, and steward community reading circles.',
        lessons: [
          {
            slug: 'accredited-reader',
            title: 'Stewardship & Mentorship as a Master Reader',
            bodyMd: 'Signed off by the Elder Guild or Gussy & Grymm for demonstrated ethical excellence, teaching, and mentorship.',
            codexEntryIds: ['elder--mentoring-seekers-and-apprentices-with-humility', 'divination--ansuz'],
            ezineArticleIds: [],
            reflectionPrompt: 'What makes a reader trustworthy in a community space?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-animal-guild',
    name: 'Animal Guild',
    pilot: false,
    specialStructure: 'standard',
    structureNote: '35 Animal Guild Compendium entries, wildlife ethics, and Pet-Safe craft standards.',
    tiers: STANDARD_TIERS('guilds-animal-guild'),
    tracks: [
      {
        tierLevel: 0,
        title: 'Seeker — 28 Days of Wildlife & Familiar Noticing',
        summary: 'Observe local wildlife respectfully and learn pet-safe altar habits.',
        lessons: [
          {
            slug: 'orientation',
            title: 'Animal Guild Orientation & Living-Creature Respect',
            bodyMd: 'We honor real living animals first — wildlife habitats, domestic companions, and folklore without romanticizing harm or disturbing nests.',
            codexEntryIds: ['animal--cat', 'animal--crow', 'animal--dog'],
            ezineArticleIds: [],
            reflectionPrompt: 'Which animals share your home or neighborhood, and how do you care for their wellbeing?',
          },
          {
            slug: '28-day-cycle',
            title: '28-Day Wildlife & Omen Sightings Log',
            bodyMd: 'Keep a private 28-day sightings log (never sharing exact nest/den locations publicly).',
            codexEntryIds: ['animal--bat', 'animal--butterfly', 'animal--dragonfly'],
            ezineArticleIds: [],
            reflectionPrompt: 'What ordinary creature caught your attention when you slowed down to watch?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Apprentice — Pet-Safe Craft & Animal Folklore',
        summary: 'Master pet-safe herbs, crystals, and smoke alternatives alongside respectful animal lore.',
        lessons: [
          {
            slug: 'pet-safe-altars',
            title: 'Pet-Safe Herbs, Smoke & Altar Placement',
            bodyMd: 'Protect curious paws and lungs: avoid toxic plants (lilies, alliums, baneful worts), diffuse oils cautiously, and keep small stones and flames out of reach.',
            codexEntryIds: ['animal--cat', 'animal--dog', 'artisan--fire-safe-and-pet-safe-craft-materials'],
            ezineArticleIds: [],
            reflectionPrompt: 'Audit one room or altar in your home for pet safety and note one improvement you made.',
            quiz: [
              {
                question: 'Why should exact locations of wildlife nests, dens, or roosts NEVER be posted publicly?',
                choices: ['It protects sensitive wildlife from disturbance and harm', 'Only because of GPS battery drain', 'It does not matter for birds', 'Only in winter'],
                correctIndex: 0,
                explanation: 'Keeping exact wildlife locations private protects animals from stress, poaching, and habitat disruption.',
              },
              {
                question: 'Which common household plants/herbs are toxic to cats and dogs even though humans eat them?',
                choices: ['Garlic, onions, and lilies', 'Catnip', 'Oat grass', 'Basil'],
                correctIndex: 0,
                explanation: 'Lilies are deadly to cats, and garlic/onions (alliums) are toxic to both cats and dogs.',
              },
            ],
          },
          {
            slug: 'local-wildlife-lore',
            title: 'Woodland & Sky Folklore (Crow, Bear, Beaver, Bat)',
            bodyMd: 'Study ecological roles alongside traditional folklore, honoring cultural-care notices.',
            codexEntryIds: ['animal--bear', 'animal--beaver', 'animal--crow', 'animal--bat'],
            ezineArticleIds: [],
            reflectionPrompt: 'How does understanding an animal’s real ecological role enrich its folklore?',
          },
          {
            slug: 'pollinators-and-seasons',
            title: 'Pollinators, Insects & Seasonal Transitions',
            bodyMd: 'Study butterflies, dragonflies, and backyard habitat stewardship.',
            codexEntryIds: ['animal--butterfly', 'animal--dragonfly', 'eco--earth-stewardship-and-land-spirit-reciprocity'],
            ezineArticleIds: [],
            reflectionPrompt: 'What is one small habitat-friendly choice you can make for local pollinators this year?',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Journeyman (Guild Leader) — Animal Advocacy & Folklore Features',
        summary: 'Contribute Folklore Friday animal features or local shelter/wildlife philanthropy.',
        lessons: [
          {
            slug: 'guild-contribution',
            title: 'Animal Guild Service & Philanthropy',
            bodyMd: 'Contribute a Folklore Friday animal spotlight, pet-safe guide, or support a local animal shelter/wildlife rescue drive.',
            codexEntryIds: ['animal--dog', 'animal--cat', 'eco--community-earth-care-drives'],
            ezineArticleIds: [],
            reflectionPrompt: 'Describe your practical contribution to animal care or community education.',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Mentorship & Compassionate Stewardship',
        summary: 'Mentor Animal Guild members and coordinate community animal-care initiatives.',
        lessons: [
          {
            slug: 'master-stewardship',
            title: 'Mentoring & Leading Animal Guild Stewardship',
            bodyMd: 'Guide community workshops on pet-safe craft and compassionate wildlife stewardship, confirmed by Elder Guild / Gussy & Grymm.',
            codexEntryIds: ['elder--mentoring-seekers-and-apprentices-with-humility', 'animal--bear'],
            ezineArticleIds: [],
            reflectionPrompt: 'How will you model compassionate, grounded animal stewardship for new Seekers?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-musician-guild',
    name: 'Musician Guild',
    pilot: false,
    specialStructure: 'standard',
    structureNote: '35 Musicians Guild Compendium entries — ritual chants, Bond Fyre circle etiquette, and acoustic craft.',
    tiers: STANDARD_TIERS('guilds-musician-guild'),
    tracks: [
      {
        tierLevel: 0,
        title: 'Seeker — Listening & 28 Days of Sound Practice',
        summary: 'Orientation to sacred sound, acoustic space, and 28 days of daily listening or humming.',
        lessons: [
          {
            slug: 'orientation',
            title: 'Musician Guild Orientation — Every Voice Belongs',
            bodyMd: 'You do not need formal music training to join the Musician Guild. Rhythm, humming, bells, and attentive listening all belong in the circle.',
            codexEntryIds: ['musician--acoustic-space-preparation', 'musician--altar-bell', 'tool--bell'],
            ezineArticleIds: [],
            reflectionPrompt: 'What sound or song immediately helps you settle into sacred space?',
          },
          {
            slug: '28-day-cycle',
            title: '28-Day Sound & Chant Cycle',
            bodyMd: 'Spend five minutes a day for 28 days listening to natural soundscapes, practicing a chant, or keeping rhythm.',
            codexEntryIds: ['musician--circle-opening-chant', 'musician--circle-closing-chant'],
            ezineArticleIds: [],
            reflectionPrompt: 'How did a daily 5-minute sound practice affect your focus or breath?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Apprentice — Ritual Chants, Instruments & Bond Fyre Etiquette',
        summary: 'Learn circle chants, acoustic care, and communal fire-circle etiquette.',
        lessons: [
          {
            slug: 'bond-fyre-etiquette',
            title: 'Bond Fyre & Communal Fire Circle Etiquette',
            bodyMd: 'Learn how to listen to the group pulse, leave space for quiet voices, and respect fire-circle rhythm.',
            codexEntryIds: ['musician--bond-fyre-and-communal-fire-circle-etiquette', 'musician--call-and-response-chanting-for-groups'],
            ezineArticleIds: [],
            reflectionPrompt: 'What makes a group drum or chant circle feel welcoming rather than overwhelming?',
            quiz: [
              {
                question: 'In a communal Bond Fyre drum or chant circle, what is the best way to join an established rhythm?',
                choices: ['Play as loudly as possible to take over the tempo', 'Listen first, match the shared pulse, and leave dynamic space for others', 'Start a competing tempo', 'Ignore the chant leader'],
                correctIndex: 1,
                explanation: 'Listening first and supporting the shared pulse keeps communal music grounded and inclusive.',
              },
            ],
          },
          {
            slug: 'ritual-instruments',
            title: 'Altar Bells, Bullroarers & Acoustic Instruments',
            bodyMd: 'Explore traditional ritual sound tools and how to match volume to indoor vs outdoor spaces.',
            codexEntryIds: ['musician--altar-bell', 'musician--bullroarer', 'musician--acoustic-space-preparation'],
            ezineArticleIds: [],
            reflectionPrompt: 'Which instrument or vocal technique fits your home practice best?',
          },
          {
            slug: 'seasonal-chants',
            title: 'Seasonal Chants for the Wheel of the Year',
            bodyMd: 'Learn opening, closing, and Sabbat chants you can share in small or large gatherings.',
            codexEntryIds: ['musician--beltane-chant-fire-and-flower', 'musician--circle-opening-chant', 'musician--circle-closing-chant'],
            ezineArticleIds: [],
            reflectionPrompt: 'Write or adapt a short four-line seasonal chant for the upcoming Sabbat.',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Journeyman (Guild Leader) — Leading Chants & Circle Music',
        summary: 'Lead call-and-response chants and contribute musical offerings to gatherings or the eZine.',
        lessons: [
          {
            slug: 'guild-contribution',
            title: 'Leading Call-and-Response & Musical Contribution',
            bodyMd: 'Lead a chant at a gathering, contribute lyrics/sheet notes to the eZine, or host a community song circle.',
            codexEntryIds: ['musician--call-and-response-chanting-for-groups', 'musician--beltane-chant-fire-and-flower'],
            ezineArticleIds: [],
            reflectionPrompt: 'Describe the chant, workshop, or musical piece you are contributing to the community.',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Bardic Mentorship & Ritual Sound Stewardship',
        summary: 'Mentor emerging ritual musicians and steward community music archives.',
        lessons: [
          {
            slug: 'master-stewardship',
            title: 'Mentoring & Preserving Community Songs',
            bodyMd: 'Teach vocal/rhythm confidence to shy newcomers and archive community chants, signed off by Elder Guild / Gussy & Grymm.',
            codexEntryIds: ['elder--archiving-recipes-stories-and-lessons-for-future-members', 'musician--circle-closing-chant'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do you help someone who says "I cannot sing" feel at home in a chant circle?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-artisan-guild',
    name: 'Artisan Guild',
    pilot: false,
    specialStructure: 'standard',
    structureNote: '30 Artisan Guild Compendium entries — sacred handcraft, WytchCraft Night, and fire/pet-safe materials.',
    tiers: STANDARD_TIERS('guilds-artisan-guild'),
    tracks: [
      {
        tierLevel: 0,
        title: 'Seeker — 28 Days of Mindful Making',
        summary: 'Orientation to sacred handcraft and a 28-day creative practice.',
        lessons: [
          {
            slug: 'orientation',
            title: 'Artisan Guild Orientation & WytchCraft Night',
            bodyMd: 'Making with your own hands weaves intention into ordinary materials. Whether you stitch, carve, bind books, or dress candles, your craft belongs here.',
            codexEntryIds: ['artisan--altar-cloths-and-sacred-embroidery', 'artisan--hand-bound-books-of-shadows', 'tool--book-of-shadows'],
            ezineArticleIds: [],
            reflectionPrompt: 'What medium or craft makes you lose track of time in the best way?',
          },
          {
            slug: '28-day-cycle',
            title: '28-Day Creative Sketch & Craft Cycle',
            bodyMd: 'Spend a few minutes daily for 28 days sketching, stitching, or working on a single sacred craft project.',
            codexEntryIds: ['artisan--botanical-inks-and-natural-dyes', 'artisan--candle-dressing-and-carving'],
            ezineArticleIds: [],
            reflectionPrompt: 'What did you learn about patience and intention while creating over 28 days?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Apprentice — Material Safety & Sacred Toolcraft',
        summary: 'Master fire-safe and pet-safe craft materials alongside classic altar tools.',
        lessons: [
          {
            slug: 'craft-safety',
            title: 'Fire-Safe & Pet-Safe Craft Materials',
            bodyMd: 'Never overload dressed candles with dry flammable herbs or paper; check glues, dyes, and oils around kids and pets.',
            codexEntryIds: ['artisan--fire-safe-and-pet-safe-craft-materials', 'artisan--candle-dressing-and-carving'],
            ezineArticleIds: [],
            reflectionPrompt: 'What fire-safety check do you always do before lighting a dressed candle?',
            quiz: [
              {
                question: 'What is the safest way to dress a pillar or taper candle with herbs?',
                choices: ['Pack thick dried leaves directly around the wick', 'Use minimal oil/pinch of herbs away from the wick, or place herbs in a heat-safe ring around the holder', 'Wrap the candle in dried moss', 'Leave it burning unattended'],
                correctIndex: 1,
                explanation: 'Dried herbs near a wick can flare up; keeping botanicals minimal and away from the flame prevents fire hazards.',
              },
            ],
          },
          {
            slug: 'sacred-tools',
            title: 'Crafting Altar Cloths, Besoms & Ritual Vessels',
            bodyMd: 'Explore the symbolism and practical construction of everyday ritual tools.',
            codexEntryIds: ['artisan--altar-cloths-and-sacred-embroidery', 'artisan--besoms-and-ritual-brooms', 'artisan--chalices-and-ritual-vessels'],
            ezineArticleIds: [],
            reflectionPrompt: 'Which ritual tool would you most like to handcraft or refurbish from thrifted materials?',
          },
          {
            slug: 'bookbinding-and-inks',
            title: 'Hand-Bound Books of Shadows & Botanical Inks',
            bodyMd: 'Learn beginner pamphlet stitching and plant-based inks for personal grimoire pages.',
            codexEntryIds: ['artisan--hand-bound-books-of-shadows', 'artisan--botanical-inks-and-natural-dyes', 'artisan--athame-and-boline-craft'],
            ezineArticleIds: [],
            reflectionPrompt: 'Describe a handmade journal or ink experiment you want to try.',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Journeyman (Guild Leader) — Majickal Monday & WytchCraft Night',
        summary: 'Share a step-by-step tutorial or help host WytchCraft Night.',
        lessons: [
          {
            slug: 'guild-contribution',
            title: 'Artisan Tutorial or WytchCraft Night Contribution',
            bodyMd: 'Contribute a Majickal Monday maker tutorial, eZine craft guide, or help facilitate WytchCraft Night.',
            codexEntryIds: ['artisan--candle-dressing-and-carving', 'artisan--besoms-and-ritual-brooms'],
            ezineArticleIds: ['zine--may-june-2026'],
            reflectionPrompt: 'Outline the craft tutorial or workshop you are contributing.',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Master Maker & Community Craft Mentor',
        summary: 'Teach hands-on workshops and mentor emerging artisans.',
        lessons: [
          {
            slug: 'master-stewardship',
            title: 'Teaching & Stewarding Artisan Craft',
            bodyMd: 'Lead inclusive, budget-friendly workshops and mentor Apprentices, signed off by Elder Guild / Gussy & Grymm.',
            codexEntryIds: ['elder--mentoring-seekers-and-apprentices-with-humility', 'artisan--hand-bound-books-of-shadows'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do you make sacred handcraft accessible to members working on a tight budget?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-forager-guild',
    name: 'Forager Guild',
    pilot: false,
    specialStructure: 'safety_required',
    structureNote: 'Includes a required Toxic-Plant & Look-Alike Safety Check (all 70 Compendium toxic warnings) before wild harvesting. Pairs with Personal Foraging Log.',
    tiers: STANDARD_TIERS('guilds-forager-guild', {
      t1Desc: 'Self-paced bioregion study + required Toxic Look-Alike Safety Check (70 toxic warnings) before field harvesting.',
    }),
    tracks: [
      {
        tierLevel: 0,
        title: 'Seeker — 28 Days of Local Bioregion Observation',
        summary: 'Learn your bioregion, USDA zone, and observe wild spaces without harvesting for 28 days.',
        lessons: [
          {
            slug: 'orientation',
            title: 'Forager Orientation — Observe Before You Harvest',
            bodyMd: 'Good foragers spend far more time learning their land than taking from it. Set your optional USDA Hardiness Zone in Practice Settings and explore your Personal Foraging Log.',
            codexEntryIds: ['forager--bioregion-great-lakes-and-midwest', 'forager--bioregion-northeast-and-appalachian', 'forager--cleansing-and-resetting-found-and-secondhand-ritual-objects'],
            ezineArticleIds: [],
            reflectionPrompt: 'What bioregion do you live in, and what public park or yard can you observe legally and safely?',
          },
          {
            slug: '28-day-cycle',
            title: '28-Day Look-Only Field Log',
            bodyMd: 'Record at least 6 wild sightings in your private Personal Foraging Log over 28 days — photographing and sketching only, without ingesting.',
            codexEntryIds: ['forager--bioregion-plains-and-prairie', 'forager--bioregion-southeast-and-gulf'],
            ezineArticleIds: [],
            reflectionPrompt: 'What seasonal shift did you notice in your local flora over 28 days?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Apprentice — Toxic Look-Alikes, Law & Sustainable Harvesting',
        summary: 'Pass the required Toxic-Plant Safety Check and master ethical, legal foraging.',
        lessons: [
          {
            slug: 'toxic-foraging-safety-check',
            title: 'Required Toxic-Plant & Look-Alike Safety Check (70 Warnings)',
            bodyMd: 'Before harvesting any wild plant, every Forager Apprentice must pass this safety check grounded in the 70 Compendium toxic/baneful warnings. Never rely on camera plant-ID apps, never harvest near sprayed roadsides, and never take more than a sustainable fraction.',
            codexEntryIds: ['plant--autumn-crocus', 'plant--bittersweet-nightshade', 'plant--black-nightshade', 'plant--death-camas', 'plant--cuckoo-pint'],
            ezineArticleIds: [],
            reflectionPrompt: 'Describe your personal 3-step verification rule before ever harvesting a wild plant.',
            isSafetyCheck: true,
            quiz: [
              {
                question: 'Why does the Forager Guild forbid relying solely on phone camera plant-ID apps?',
                choices: ['Camera apps frequently misidentify deadly toxic look-alikes (such as Poison Hemlock or Death Camas)', 'Camera apps drain battery too fast', 'They only work in summer', 'They cannot photograph green leaves'],
                correctIndex: 0,
                explanation: 'Automated camera ID makes fatal errors on look-alikes; always cross-check botanical keys and trusted regional field guides.',
              },
              {
                question: 'What is the sustainable "Honorable Harvest" guideline for abundant, non-threatened wild plants?',
                choices: ['Take the entire patch so it grows back faster', 'Never take the first plant you see, verify it is abundant and legal, and take well under one-third (often 10% or less)', 'Pull plants up by the roots every time', 'Harvest endangered native species if needed for ritual'],
                correctIndex: 1,
                explanation: 'Ethical foraging protects plant populations, leaves plenty for wildlife, and never harvests at-risk species.',
              },
              {
                question: 'Why should you avoid foraging along busy roadsides, railroad tracks, or treated lawns?',
                choices: ['Heavy metals, exhaust residue, herbicides, and pet waste contaminate the plants', 'Plants there have fewer magical correspondences', 'Only because of traffic noise', 'Roadside plants are always safe after rain'],
                correctIndex: 0,
                explanation: 'Soil and foliage near roads and sprayed areas absorb toxins and herbicides that washing cannot remove.',
              },
              {
                question: 'Which of these is a lethal toxic bulb/plant flagged in the Compendium Baneful Worts shelf?',
                choices: ['Death Camas / Autumn Crocus', 'Dandelion', 'Plantain leaf', 'Wild violet'],
                correctIndex: 0,
                explanation: 'Death Camas and Autumn Crocus are deadly toxic look-alikes to wild onions/ramps.',
              },
              {
                question: 'Before foraging on any land you do not own, what must you verify?',
                choices: ['Local park rules, land ownership, and explicit permission', 'Nothing if you carry a small basket', 'Only that nobody is watching', 'Only the moon phase'],
                correctIndex: 0,
                explanation: 'Respect land laws, private property, and conservation rules at all times.',
              },
            ],
          },
          {
            slug: 'bioregional-literacy',
            title: 'Bioregional Seasons & Urban Foraging',
            bodyMd: 'Study how North American bioregions shift bloom times and how urban/secondhand foraging honors reciprocity.',
            codexEntryIds: ['forager--bioregion-great-lakes-and-midwest', 'forager--bioregion-pacific-northwest-and-west-coast', 'forager--cleansing-and-resetting-found-and-secondhand-ritual-objects'],
            ezineArticleIds: [],
            reflectionPrompt: 'How does your local climate shape what is abundant in spring vs autumn?',
          },
          {
            slug: 'invasive-harvesting',
            title: 'Foraging Invasive Species as Land Care',
            bodyMd: 'Learn how responsibly harvesting abundant invasives (where unsprayed and legal) supports native ecosystems.',
            codexEntryIds: ['eco--invasive-species-awareness-and-removal', 'forager--bioregion-rocky-mountain-and-high-desert'],
            ezineArticleIds: [],
            reflectionPrompt: 'Name one common invasive plant in your region and how removing it helps native flora.',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Journeyman (Guild Leader) — Regional Guides & Field Walks',
        summary: 'Contribute a regional seasonal foraging guide or lead an observation-only plant walk.',
        lessons: [
          {
            slug: 'guild-contribution',
            title: 'Forager Guild Contribution',
            bodyMd: 'Publish a verified bioregional plant spotlight with toxic look-alike notes or help lead a community nature walk.',
            codexEntryIds: ['forager--bioregion-great-lakes-and-midwest', 'eco--earth-stewardship-and-land-spirit-reciprocity'],
            ezineArticleIds: [],
            reflectionPrompt: 'Summarize the regional foraging guide or walk you are contributing.',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Field Mentorship & Safety Stewardship',
        summary: 'Mentor Forager Apprentices and uphold toxic-plant safety standards.',
        lessons: [
          {
            slug: 'master-stewardship',
            title: 'Teaching Safe, Reciprocal Foraging',
            bodyMd: 'Lead seasonal field walks and mentor Seekers/Apprentices, signed off by Elder Guild / Gussy & Grymm.',
            codexEntryIds: ['elder--mentoring-seekers-and-apprentices-with-humility', 'forager--bioregion-southwest-and-arid'],
            ezineArticleIds: [],
            reflectionPrompt: 'What habit keeps experienced foragers humble and safe year after year?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-eco-guild',
    name: 'Eco Guild',
    pilot: false,
    specialStructure: 'standard',
    structureNote: '20 Eco Guild Compendium entries — land reciprocity, dark-sky care, composting offerings, and community cleanups.',
    tiers: STANDARD_TIERS('guilds-eco-guild'),
    tracks: [
      {
        tierLevel: 0,
        title: 'Seeker — 28 Days of Land Reciprocity',
        summary: 'Orientation to earth stewardship and 28 days of small daily eco-magic habits.',
        lessons: [
          {
            slug: 'orientation',
            title: 'Eco Guild Orientation — Reciprocity Over Extraction',
            bodyMd: 'Eco-witchcraft turns reverence for the Earth into practical, everyday stewardship: composting, dark skies, native plants, and community care.',
            codexEntryIds: ['eco--earth-stewardship-and-land-spirit-reciprocity', 'eco--energy-conservation-as-daily-magic'],
            ezineArticleIds: [],
            reflectionPrompt: 'What small daily habit already connects your spiritual life to caring for the Earth?',
          },
          {
            slug: '28-day-cycle',
            title: '28-Day Stewardship Habit Log',
            bodyMd: 'Track one realistic stewardship habit (composting, litter pickup, energy reduction, native planting) for 28 days.',
            codexEntryIds: ['eco--composting-ritual-offerings-responsibly', 'eco--dark-sky-and-light-pollution-awareness'],
            ezineArticleIds: [],
            reflectionPrompt: 'What changed in your household or neighborhood over 28 days of steady care?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Apprentice — Responsible Offerings, Sourcing & Habitats',
        summary: 'Learn wildlife-safe ritual offerings, ethical sourcing, and invasive species awareness.',
        lessons: [
          {
            slug: 'responsible-offerings',
            title: 'Composting & Wildlife-Safe Ritual Offerings',
            bodyMd: 'Never leave salt on soil, plastic/wax in woods, or foods harmful to wildlife. Learn biodegradable, land-honoring alternatives.',
            codexEntryIds: ['eco--composting-ritual-offerings-responsibly', 'eco--carbon-conscious-sabbat-feasting'],
            ezineArticleIds: [],
            reflectionPrompt: 'How will you adapt an outdoor ritual offering so it leaves the land healthier than you found it?',
            quiz: [
              {
                question: 'Why should ritual salt NEVER be poured directly onto soil or grass outdoors?',
                choices: ['Salt sterilizes soil and harms plants and micro-ecosystems', 'Salt attracts rain', 'Salt only works indoors', 'It is harmless in any amount'],
                correctIndex: 0,
                explanation: 'Salt damages soil biology and kills plants; use water, spoken blessing, or a dish indoors instead.',
              },
            ],
          },
          {
            slug: 'dark-sky-and-invasive-care',
            title: 'Dark Skies & Native Habitat Protection',
            bodyMd: 'Explore how reducing outdoor light pollution helps nocturnal pollinators and birds, and how invasive removal heals land.',
            codexEntryIds: ['eco--dark-sky-and-light-pollution-awareness', 'eco--invasive-species-awareness-and-removal'],
            ezineArticleIds: [],
            reflectionPrompt: 'What is one dark-sky or native-plant step you can take this season?',
          },
          {
            slug: 'ethical-sourcing',
            title: 'Ethical Sourcing & Low-Waste Sabbats',
            bodyMd: 'Plan low-waste community feasts and mindful material choices.',
            codexEntryIds: ['eco--ethical-crystal-and-mineral-sourcing-awareness', 'eco--carbon-conscious-sabbat-feasting'],
            ezineArticleIds: [],
            reflectionPrompt: 'Sketch a low-waste Sabbat meal or gathering checklist.',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Journeyman (Guild Leader) — Community Earth Care Drives',
        summary: 'Organize or contribute to a community cleanup, native-seed swap, or Eco Guild article.',
        lessons: [
          {
            slug: 'guild-contribution',
            title: 'Organizing Community Earth Care',
            bodyMd: 'Help lead a litter cleanup, native seed swap, or publish a practical Eco Guild guide.',
            codexEntryIds: ['eco--community-earth-care-drives', 'eco--earth-stewardship-and-land-spirit-reciprocity'],
            ezineArticleIds: [],
            reflectionPrompt: 'Describe your Eco Guild community action or educational piece.',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Bioregional Stewardship & Mentorship',
        summary: 'Mentor Eco Apprentices and guide long-term community sustainability.',
        lessons: [
          {
            slug: 'master-stewardship',
            title: 'Mentoring & Long-Term Land Stewardship',
            bodyMd: 'Steward seasonal eco-initiatives and mentor Seekers/Apprentices, signed off by Elder Guild / Gussy & Grymm.',
            codexEntryIds: ['elder--mentoring-seekers-and-apprentices-with-humility', 'eco--community-earth-care-drives'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do you keep eco-stewardship joyful and sustainable rather than guilt-driven?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-ancestor-guild',
    name: 'Ancestor Guild',
    pilot: false,
    specialStructure: 'standard',
    structureNote: '25 Ancestor Guild Compendium entries + Free Ancestor Core (/community/ancestors) for place-history research and private remembrance.',
    tiers: STANDARD_TIERS('guilds-ancestor-guild'),
    tracks: [
      {
        tierLevel: 0,
        title: 'Seeker — Inclusive Lineage & 28-Day Remembrance Cycle',
        summary: 'Honor ancestors of blood, chosen family, craft, and land — no paid tree tools required.',
        lessons: [
          {
            slug: 'orientation',
            title: 'Ancestors of Blood, Chosen Family & Craft',
            bodyMd: 'Ancestral work at The Purple Door is inclusive and trauma-informed. You may honor loving blood kin, chosen family, craft forebears, or the history of the places where people lived.',
            codexEntryIds: ['ancestor--ancestors-of-blood-chosen-family-and-craft', 'ancestor--healing-and-working-with-difficult-or-unknown-lineages'],
            ezineArticleIds: ['zine--samhain-2025'],
            reflectionPrompt: 'Which ancestors — of blood, chosen family, craft, or land — feel safest and warmest to honor first?',
          },
          {
            slug: '28-day-cycle',
            title: '28-Day Ancestor Altar & Memory Log',
            bodyMd: 'Refresh a simple glass of water and candle or journal one family/place memory across 28 days using the Free Ancestor Core (/community/ancestors).',
            codexEntryIds: ['ancestor--building-an-ancestor-altar-the-beloved-dead', 'ancestor--ancestral-offerings-water-light-food-and-storytelling'],
            ezineArticleIds: [],
            reflectionPrompt: 'What memory, recipe, or story surfaced when you set aside quiet time for remembrance?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Apprentice — Place-History Research & Respectful Stewardship',
        summary: 'Research where ancestors lived using free archives (maps, newspapers, census, county histories) and practice respectful cemetery etiquette.',
        lessons: [
          {
            slug: 'place-history-research',
            title: 'Researching Where Your Ancestors Lived (Free Archives)',
            bodyMd: 'Go beyond names on a tree: explore Sanborn fire insurance maps, Chronicling America newspapers, county histories, and census records to understand daily life in a specific town and decade.',
            codexEntryIds: ['ancestor--researching-where-your-ancestors-lived', 'ancestor--historical-maps-and-sanborn-fire-insurance-maps', 'ancestor--local-newspapers-and-chronicling-america-research', 'ancestor--census-records-as-windows-into-daily-life'],
            ezineArticleIds: [],
            reflectionPrompt: 'Choose one town and decade connected to your family or community and note two free archive sources you explored.',
            quiz: [
              {
                question: 'Why do historians remind you to check historical county boundaries when searching 1800s records?',
                choices: ['County lines shifted over time, so an ancestor’s records may be filed under a parent or neighboring county', 'Counties never changed in the US', 'Only state capitals kept records', 'It only matters after 1990'],
                correctIndex: 0,
                explanation: 'County and township borders moved frequently; checking the boundary for that specific decade prevents missed records.',
              },
              {
                question: 'What is proper cemetery etiquette when visiting historic graves?',
                choices: ['Do rubbings on fragile weathered stones with harsh wax', 'Leave no trash, never lean on or rub fragile stones, respect posted hours, and photograph without touching', 'Take loose stones home as keepsakes', 'Climb fences after dark'],
                correctIndex: 1,
                explanation: 'Respectful visiting protects fragile historic headstones and honors families and caretakers.',
              },
            ],
          },
          {
            slug: 'cemetery-and-oral-history',
            title: 'Cemetery Stewardship & Interviewing Living Elders',
            bodyMd: 'Learn respectful graveyard etiquette and consent-based oral history interviews with living family or community elders.',
            codexEntryIds: ['ancestor--cemetery-stewardship-and-respectful-visiting', 'ancestor--cemetery-and-headstone-symbolism', 'ancestor--interviewing-living-elders-and-oral-history-prompts'],
            ezineArticleIds: [],
            reflectionPrompt: 'Write three open-ended oral history questions you would love to ask an elder.',
          },
          {
            slug: 'samhain-and-supernatural-saturday',
            title: 'Samhain, Dumb Suppers & Supernatural Saturday',
            bodyMd: 'Explore traditional remembrance rituals, naming forgotten forebears, and preserving heirlooms.',
            codexEntryIds: ['ancestor--samhain-and-thinning-of-the-veil-practices', 'ancestor--dumb-supper-ritual-and-etiquette', 'ancestor--preserving-old-photos-letters-and-family-heirlooms'],
            ezineArticleIds: ['zine--samhain-2025'],
            reflectionPrompt: 'How do you honor the Beloved Dead during Samhain or Supernatural Saturday?',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Journeyman (Guild Leader) — Place Portraits & Community History',
        summary: 'Craft a sourced Place Portrait or lead a Supernatural Saturday remembrance discussion.',
        lessons: [
          {
            slug: 'guild-contribution',
            title: 'Ancestor Guild Contribution',
            bodyMd: 'Contribute a sourced Place Portrait, Supernatural Saturday prompt, or eZine historical essay.',
            codexEntryIds: ['ancestor--county-histories-and-local-historical-societies', 'ancestor--supernatural-saturday-ancestral-reflections'],
            ezineArticleIds: [],
            reflectionPrompt: 'Summarize the historical place portrait or remembrance guide you are contributing.',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Historical Mentorship & Ancestral Stewardship',
        summary: 'Mentor researchers in ethical place-history craft and trauma-informed remembrance.',
        lessons: [
          {
            slug: 'master-stewardship',
            title: 'Stewarding Ancestral Memory & Historical Craft',
            bodyMd: 'Guide community workshops on historical research and compassionate remembrance, signed off by Elder Guild / Gussy & Grymm.',
            codexEntryIds: ['elder--archiving-recipes-stories-and-lessons-for-future-members', 'ancestor--honoring-land-and-community-ancestors'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do you help members who have painful or unknown family histories feel welcomed in the Ancestor Guild?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-oracle-guild',
    name: 'Oracle Guild',
    pilot: false,
    specialStructure: 'standard',
    structureNote: '20 Oracle Guild Compendium entries — grounded intuition, dream journaling, and avoiding spiritual bypassing.',
    tiers: STANDARD_TIERS('guilds-oracle-guild'),
    tracks: [
      {
        tierLevel: 0,
        title: 'Seeker — 28 Days of Grounded Intuition & Dream Notes',
        summary: 'Orientation to intuitive literacy, grounding, and a 28-day dream/intuition journal.',
        lessons: [
          {
            slug: 'orientation',
            title: 'Oracle Guild Orientation — Intuition Without Anxiety',
            bodyMd: 'Healthy intuitive practice stays deeply rooted in the body, ordinary reality, and emotional honesty. Learn to tell quiet intuition apart from anxious rumination.',
            codexEntryIds: ['oracle--distinguishing-intuition-from-anxiety', 'oracle--avoiding-spiritual-bypassing-and-burnout'],
            ezineArticleIds: [],
            reflectionPrompt: 'How does calm intuition feel in your body compared to anxious urgency?',
          },
          {
            slug: '28-day-cycle',
            title: '28-Day Dream & Quiet Noticing Log',
            bodyMd: 'Record dreams, stray symbols, or quiet nudges for 28 days in your private Book of Shadows without forcing meaning.',
            codexEntryIds: ['oracle--dream-incubation-and-dream-journaling', 'oracle--automatic-writing-and-stream-of-consciousness-journaling'],
            ezineArticleIds: [],
            reflectionPrompt: 'What recurring dream image or quiet theme appeared over 28 days?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Apprentice — The Clairs, Grounding & Discernment',
        summary: 'Explore clairvoyance, clairaudience, clairsentience, and claircognizance with healthy discernment.',
        lessons: [
          {
            slug: 'discernment-and-grounding',
            title: 'Discernment, Consent & Avoiding Spiritual Bypassing',
            bodyMd: 'Never give unsolicited "psychic messages" to others, and never replace mental-health support with trance work.',
            codexEntryIds: ['oracle--distinguishing-intuition-from-anxiety', 'oracle--avoiding-spiritual-bypassing-and-burnout'],
            ezineArticleIds: [],
            reflectionPrompt: 'What grounding ritual brings you reliably back to earth after deep meditation?',
            quiz: [
              {
                question: 'What is the Oracle Guild rule about sharing intuitive impressions with another community member?',
                choices: ['Always deliver unsolicited messages immediately', 'Ask explicit consent first, hold impressions lightly, and respect their boundary if they say no', 'Insist your impression is absolute truth', 'Post private impressions in public chat'],
                correctIndex: 1,
                explanation: 'Consent and humility protect both the receiver and the practitioner.',
              },
            ],
          },
          {
            slug: 'four-clairs',
            title: 'Exploring the Four Clairs',
            bodyMd: 'Notice whether your intuition speaks mainly through images, words/sound, bodily sensation, or sudden knowing.',
            codexEntryIds: ['oracle--developing-clairvoyance-clear-seeing', 'oracle--developing-clairaudience-clear-hearing', 'oracle--developing-clairsentience-clear-feeling', 'oracle--developing-claircognizance-clear-knowing'],
            ezineArticleIds: [],
            reflectionPrompt: 'Which of the four clairs feels most natural to you, and how do you test it gently?',
          },
          {
            slug: 'dream-and-writing-craft',
            title: 'Dream Incubation & Stream-of-Consciousness Journaling',
            bodyMd: 'Use gentle bedtime prompts and timed free-writing to surface creative insight.',
            codexEntryIds: ['oracle--dream-incubation-and-dream-journaling', 'oracle--automatic-writing-and-stream-of-consciousness-journaling'],
            ezineArticleIds: [],
            reflectionPrompt: 'Try a 5-minute stream-of-consciousness prompt and note one grounded takeaway.',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Journeyman (Guild Leader) — Holding Grounded Space',
        summary: 'Contribute Supernatural Saturday prompts or help facilitate a grounded dream/intuition circle.',
        lessons: [
          {
            slug: 'guild-contribution',
            title: 'Oracle Guild Contribution',
            bodyMd: 'Share a grounded dream-journaling guide, Supernatural Saturday prompt, or eZine reflection.',
            codexEntryIds: ['oracle--dream-incubation-and-dream-journaling', 'healer--breathwork-and-nervous-system-grounding'],
            ezineArticleIds: [],
            reflectionPrompt: 'Describe the grounded Oracle resource you are contributing.',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Wise Discernment & Mentorship',
        summary: 'Mentor Oracle Apprentices in ethical, trauma-informed intuitive craft.',
        lessons: [
          {
            slug: 'master-stewardship',
            title: 'Mentoring Grounded Oracles',
            bodyMd: 'Guide community workshops on discernment and burnout prevention, confirmed by Elder Guild / Gussy & Grymm.',
            codexEntryIds: ['elder--holding-space-and-listening-without-controlling', 'oracle--avoiding-spiritual-bypassing-and-burnout'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do you recognize and gently support a practitioner experiencing spiritual burnout?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-healer-guild',
    name: 'Healer Guild',
    pilot: false,
    specialStructure: 'standard',
    structureNote: '23 Healer Guild Compendium entries — Soul Care Sundays, breathwork, trauma-informed consent, and complementary wellness (never replacing medical care).',
    tiers: STANDARD_TIERS('guilds-healer-guild'),
    tracks: [
      {
        tierLevel: 0,
        title: 'Seeker — 28 Days of Soul Care & Grounding',
        summary: 'Orientation to complementary soul care and 28 days of gentle nervous-system grounding.',
        lessons: [
          {
            slug: 'orientation',
            title: 'Healer Guild Orientation & Scope of Care',
            bodyMd: 'Healer Guild practices are spiritual and complementary soul care — they NEVER diagnose, prescribe, or replace licensed medical or mental-health care.',
            codexEntryIds: ['healer--breathwork-and-nervous-system-grounding', 'healer--consent-and-trauma-informed-space-holding'],
            ezineArticleIds: [],
            reflectionPrompt: 'What gentle soul-care practice helps you exhale after a demanding week?',
          },
          {
            slug: '28-day-cycle',
            title: '28-Day Soul Care & Rest Check-In',
            bodyMd: 'Spend five quiet minutes daily for 28 days practicing breathwork, comfort tea, or compassionate rest.',
            codexEntryIds: ['healer--comfort-teas-and-herbal-infusions-for-soul-care', 'healer--color-and-light-visualization'],
            ezineArticleIds: [],
            reflectionPrompt: 'What did 28 days of small, consistent rest teach you about caring for yourself first?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Apprentice — Consent, Grounding & Complementary Craft',
        summary: 'Practice trauma-informed space holding, candle prayers, and mineral/tea safety.',
        lessons: [
          {
            slug: 'consent-and-scope',
            title: 'Consent, Trauma-Informed Space & Medical Boundaries',
            bodyMd: 'Always ask consent before offering energy work, touch, or prayers for someone, and honor medical boundaries clearly.',
            codexEntryIds: ['healer--consent-and-trauma-informed-space-holding', 'healer--distance-healing-and-candle-prayers'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do you respond kindly when someone asks for medical advice beyond spiritual soul care?',
            quiz: [
              {
                question: 'What is the Healer Guild’s non-negotiable boundary regarding medical or mental-health conditions?',
                choices: ['Spiritual practices complement care and NEVER replace licensed medical or mental-health professionals', 'Herbal teas can replace prescribed medication', 'Energy work diagnoses illness', 'Consent is optional for distance work'],
                correctIndex: 0,
                explanation: 'Soul care supports wellbeing alongside — never instead of — licensed medical and mental-health care.',
              },
            ],
          },
          {
            slug: 'nervous-system-and-visualization',
            title: 'Breathwork, Light Visualization & Comfort Teas',
            bodyMd: 'Build a toolkit of accessible, low-cost soothing practices for stressful days.',
            codexEntryIds: ['healer--breathwork-and-nervous-system-grounding', 'healer--color-and-light-visualization', 'healer--comfort-teas-and-herbal-infusions-for-soul-care'],
            ezineArticleIds: [],
            reflectionPrompt: 'Which two grounding techniques work fastest for you when you feel stretched thin?',
          },
          {
            slug: 'crystal-safety-for-healers',
            title: 'Crystal Healing Foundations & Mineral Safety',
            bodyMd: 'Combine gentle crystal placement with strict water-safe and toxin awareness.',
            codexEntryIds: ['healer--crystal-healing-foundations', 'healer--crystal-safety-water-safe-sun-safe-and-toxic-minerals'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do you keep a healing session simple, comfortable, and physically safe?',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Journeyman (Guild Leader) — Soul Care Sundays & Community Support',
        summary: 'Help hold Soul Care Sundays or contribute a compassionate soul-care guide.',
        lessons: [
          {
            slug: 'guild-contribution',
            title: 'Healer Guild Contribution',
            bodyMd: 'Contribute a Soul Care Sunday reflection, candle-wall prayer practice, or eZine wellness guide.',
            codexEntryIds: ['healer--distance-healing-and-candle-prayers', 'healer--breathwork-and-nervous-system-grounding'],
            ezineArticleIds: [],
            reflectionPrompt: 'Describe the soul-care resource or community service you are contributing.',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Compassionate Mentorship & Caregiver Sustainability',
        summary: 'Mentor Healer Apprentices and model sustainable boundaries.',
        lessons: [
          {
            slug: 'master-stewardship',
            title: 'Sustaining the Healer & Mentoring Others',
            bodyMd: 'Teach compassionate boundaries and mentor Seekers/Apprentices, signed off by Elder Guild / Gussy & Grymm.',
            codexEntryIds: ['elder--boundaries-and-energy-care-for-elders', 'healer--consent-and-trauma-informed-space-holding'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do you prevent caregiver fatigue while serving a community?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-warrior-guild',
    name: 'Warrior Guild',
    pilot: false,
    specialStructure: 'standard',
    structureNote: '22 Warrior Guild Compendium entries — courage, healthy boundaries, de-escalation, warding, and community protection.',
    tiers: STANDARD_TIERS('guilds-warrior-guild'),
    tracks: [
      {
        tierLevel: 0,
        title: 'Seeker — 28 Days of Courage & Daily Discipline',
        summary: 'Orientation to protective craft, ethical boundaries, and a 28-day steady discipline.',
        lessons: [
          {
            slug: 'orientation',
            title: 'Warrior Guild Orientation — Strength in Service of Peace',
            bodyMd: 'True warrior craft is disciplined, protective, and de-escalatory — never aggressive or vengeful. It builds courage, clear boundaries, and steady presence.',
            codexEntryIds: ['warrior--courage-discipline-and-daily-practice', 'warrior--de-escalation-and-conflict-resolution-as-warrior-craft'],
            ezineArticleIds: [],
            reflectionPrompt: 'What does calm, protective strength look like in everyday life?',
          },
          {
            slug: '28-day-cycle',
            title: '28-Day Steady Discipline Practice',
            bodyMd: 'Commit to one small, honorable daily habit (posture, walk, morning ward, digital hygiene) for 28 days.',
            codexEntryIds: ['warrior--earth-and-stone-anchoring-for-resilience', 'warrior--digital-and-social-media-energetic-hygiene'],
            ezineArticleIds: [],
            reflectionPrompt: 'What shifted in your confidence when you kept one small promise to yourself for 28 days?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Apprentice — Boundaries, Warding & De-Escalation',
        summary: 'Practice home clearing, cord-cutting, digital hygiene, and calm conflict resolution.',
        lessons: [
          {
            slug: 'de-escalation-and-boundaries',
            title: 'De-Escalation, Boundaries & Digital Hygiene',
            bodyMd: 'Learn to protect your peace online and offline without fueling drama.',
            codexEntryIds: ['warrior--de-escalation-and-conflict-resolution-as-warrior-craft', 'warrior--digital-and-social-media-energetic-hygiene'],
            ezineArticleIds: [],
            reflectionPrompt: 'Describe one boundary that protects your energy while treating others with dignity.',
            quiz: [
              {
                question: 'In the Warrior Guild, what is the primary mark of disciplined strength during a tense conflict?',
                choices: ['Winning an argument loudly', 'Calm de-escalation, clear boundaries, and protecting the vulnerable', 'Escalating online drama', 'Retaliating magically'],
                correctIndex: 1,
                explanation: 'Warrior craft centers on protection, steadiness, and de-escalation.',
              },
            ],
          },
          {
            slug: 'warding-and-clearing',
            title: 'Banishing Heavy Energy & Cord-Cutting',
            bodyMd: 'Practice grounded home clearing and healthy cord-cutting for outdated attachments.',
            codexEntryIds: ['warrior--banishing-and-clearing-heavy-spaces', 'warrior--cord-cutting-for-unhealthy-attachments'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do you reset the atmosphere of your home after a difficult day?',
          },
          {
            slug: 'resilience-and-courage',
            title: 'Earth Anchoring, Solar Strength & Ancestral Courage',
            bodyMd: 'Draw resilience from grounded body practices and historical stories of everyday defenders.',
            codexEntryIds: ['warrior--earth-and-stone-anchoring-for-resilience', 'warrior--fire-and-solar-strength-work', 'warrior--ancestral-courage-and-historical-defenders'],
            ezineArticleIds: [],
            reflectionPrompt: 'Whose historical or everyday courage inspires your own practice?',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Journeyman (Guild Leader) — Community Safety & Service',
        summary: 'Serve as a welcoming steward at gatherings or contribute a boundary/protection guide.',
        lessons: [
          {
            slug: 'guild-contribution',
            title: 'Warrior Guild Community Service',
            bodyMd: 'Help with event setup/safety hospitality, or publish a practical warding/boundary guide.',
            codexEntryIds: ['warrior--courage-discipline-and-daily-practice', 'warrior--banishing-and-clearing-heavy-spaces'],
            ezineArticleIds: [],
            reflectionPrompt: 'How does your contribution help the community feel safer and more grounded?',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Guardianship & Mentorship',
        summary: 'Mentor Warrior Apprentices and model fair, steady conflict stewardship.',
        lessons: [
          {
            slug: 'master-stewardship',
            title: 'Fairness, Calm & Protective Mentorship',
            bodyMd: 'Mentor Seekers/Apprentices in disciplined protection and conflict care, signed off by Elder Guild / Gussy & Grymm.',
            codexEntryIds: ['elder--guiding-conflict-with-fairness-and-calm', 'warrior--de-escalation-and-conflict-resolution-as-warrior-craft'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do you balance firmness with compassion when protecting a community space?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-witchling-guild',
    name: 'Witchling Guild',
    pilot: false,
    specialStructure: 'witchling_family',
    structureNote: 'Parent/guardian-guided youth path (ages 3–17) in 3 age bands: Little Sprouts (3–6), Young Explorers (7–11), Teen Seekers (12–17). NO self-serve minor accounts; flame-free & non-toxic by default.',
    tiers: [
      {
        tierLevel: 0,
        name: 'Seeker — Little Sprouts (Ages 3–6, Parent-Led)',
        description: 'Parent-led sensory play, seasonal noticing, kindness habits, and flame-free wonder. No minor accounts.',
        requiresLeaderSignoff: false,
      },
      {
        tierLevel: 1,
        name: 'Apprentice — Young Explorers (Ages 7–11, Supervised)',
        description: 'Parent-supervised observation journals, windowsill culinary herbs, basic plant safety, and Folklore Friday stories.',
        requiresLeaderSignoff: false,
      },
      {
        tierLevel: 2,
        name: 'Journeyman — Teen Seekers (Ages 12–17, Guardian-Guided)',
        description: 'Private teen journal, Sabbat study, ethics/consent, and family/community projects guided by parents. No self-serve minor accounts.',
        requiresLeaderSignoff: true,
      },
      {
        tierLevel: 3,
        name: 'Master — Family Mentor & Homeschool Steward (Adults)',
        description: 'Adult parents/guardians mentoring other Witchling families and curating safe youth activities, confirmed by Elder Guild / Gussy & Grymm.',
        requiresLeaderSignoff: true,
      },
    ],
    tracks: [
      {
        tierLevel: 0,
        title: 'Little Sprouts (Ages 3–6) — Seasons & Wonder (Parent-Led)',
        summary: 'Parent/guardian-led sensory nature play, flame-free altars, and gentle kindness. Zero self-serve minor accounts.',
        lessons: [
          {
            slug: 'parent-ground-rules',
            title: 'Family Ground Rules: Parent-Guided, Flame-Free & Privacy-Safe',
            bodyMd: 'All Witchling activities are managed through an adult parent/guardian account — children and teens never create self-serve accounts. Keep altars flame-free (LED candles), use only non-toxic culinary herbs, and never post minors’ names or locations publicly.',
            codexEntryIds: ['witchling--flame-free-and-kid-safe-altar-setup', 'witchling--age-appropriate-herb-and-crystal-safety'],
            ezineArticleIds: [],
            reflectionPrompt: 'Parent/guardian note: What seasonal craft or kindness habit will your family try first?',
          },
          {
            slug: 'little-sprouts-seasons',
            title: 'Noticing Seasons & Bedtime Courage',
            bodyMd: 'Notice one seasonal change together each Sabbat and try gentle, playful bedtime courage routines.',
            codexEntryIds: ['witchling--bedtime-courage-and-monster-away-spray', 'witchling--imbolc-family-craft-and-nature-quest'],
            ezineArticleIds: [],
            reflectionPrompt: 'What seasonal wonder did your child point out this month?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Young Explorers (Ages 7–11) — Explore & Care (Parent-Supervised)',
        summary: 'Weather/moon journals, windowsill culinary herbs, and kid-safe plant & kitchen rules.',
        lessons: [
          {
            slug: 'kid-safety-basics',
            title: 'Kid-Safe Plant, Crystal & Kitchen Rules',
            bodyMd: 'Teach young explorers never to taste unknown plants or mushrooms, recognize toxic holiday plants (holly, mistletoe, yew), and cook with safe culinary herbs.',
            codexEntryIds: ['witchling--age-appropriate-herb-and-crystal-safety', 'witchling--kid-safe-kitchen-witchcraft'],
            ezineArticleIds: [],
            reflectionPrompt: 'Parent/guardian note: Which safety rule did your Young Explorer explain back in their own words?',
            quiz: [
              {
                question: 'Who manages Witchling Guild participation and accounts in the Purple Door app?',
                choices: ['Children sign up on their own', 'Adult parents or guardians only — there are NO self-serve minor accounts', 'Public profiles for kids', 'Unmoderated youth chat'],
                correctIndex: 1,
                explanation: 'Protecting minors is non-negotiable: all Witchling participation is strictly parent/guardian-managed and private.',
              },
            ],
          },
          {
            slug: 'weather-and-herb-garden',
            title: 'Cloud Watching, Windowsill Herbs & Nature Quests',
            bodyMd: 'Keep a 28-day weather/moon scrapbook together and grow a safe windowsill culinary herb.',
            codexEntryIds: ['witchling--cloud-watching-weather-and-seasons-journal', 'witchling--growing-a-windowsill-herb-garden', 'witchling--beltane-family-craft-and-nature-quest'],
            ezineArticleIds: [],
            reflectionPrompt: 'Which windowsill herb or nature quest brought the most joy this cycle?',
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Teen Seekers (Ages 12–17) — Reflect, Ethics & Family Leadership',
        summary: 'Guardian-guided ethics, consent, Sabbat leadership, and optional bridge to adult Seeker guilds at 18.',
        lessons: [
          {
            slug: 'teen-ethics-and-transition',
            title: 'Ethics, Consent & Preparing for Adult Guilds at 18',
            bodyMd: 'Teen Seekers explore personal journaling, consent, cultural care, and helping plan family Sabbats under guardian guidance. At 18, they may voluntarily open an adult account and begin any guild as a Seeker.',
            codexEntryIds: ['witchling--age-appropriate-herb-and-crystal-safety', 'sabbat--beltane', 'sabbat--samhain'],
            ezineArticleIds: [],
            reflectionPrompt: 'Parent/guardian note: What family Sabbat or community philanthropy project did your teen help plan?',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Master — Adult Family Mentor & Curriculum Steward',
        summary: 'Adult parents/educators mentoring Witchling families and crafting homeschool/family guides.',
        lessons: [
          {
            slug: 'family-mentor',
            title: 'Stewarding Safe Family & Homeschool Resources',
            bodyMd: 'Adult mentors support families with safe, inclusive seasonal curricula, confirmed by Elder Guild / Gussy & Grymm.',
            codexEntryIds: ['elder--mentoring-seekers-and-apprentices-with-humility', 'witchling--flame-free-and-kid-safe-altar-setup'],
            ezineArticleIds: [],
            reflectionPrompt: 'How can we best support busy parents teaching nature reverence at home?',
          },
        ],
      },
    ],
  },
  {
    guildId: 'guilds-elder-guild',
    name: 'Elder Guild',
    pilot: false,
    specialStructure: 'elder_council',
    structureNote: 'Council & Mentorship Archive — NOT a self-serve Seeker-to-Master ladder. Elders serve by invitation and Elder Council / Gussy & Grymm confirmation. All 13 Elder wisdom entries remain open to read.',
    tiers: [
      {
        tierLevel: 0,
        name: 'Seeker — Listening to Elder Wisdom (Open Archive)',
        description: 'Open to any member wishing to read the 13 Elder Wisdom Archive entries on aging, grief, and mentorship.',
        requiresLeaderSignoff: false,
      },
      {
        tierLevel: 1,
        name: 'Apprentice — Mentorship & Consensus Literacy',
        description: 'Study council consensus, holding space without controlling, and elder energy boundaries.',
        requiresLeaderSignoff: false,
      },
      {
        tierLevel: 2,
        name: 'Journeyman — Council Advisor (Elder-Confirmed)',
        description: 'Serving as a guild advisor, mediator, and advancement reviewer by Elder Council / Gussy & Grymm confirmation.',
        requiresLeaderSignoff: true,
      },
      {
        tierLevel: 3,
        name: 'Master — Elder Council Steward (Invited)',
        description: 'Stewarding community wisdom, signing off Master advancements, and archiving traditions for future generations.',
        requiresLeaderSignoff: true,
      },
    ],
    tracks: [
      {
        tierLevel: 0,
        title: 'Elder Wisdom Archive — Open Study & Reverence',
        summary: 'Read the Elder Guild’s open wisdom archive on aging, transitions, and humble service.',
        lessons: [
          {
            slug: 'elder-orientation',
            title: 'What the Elder Guild Is (and Is Not)',
            bodyMd: 'The Elder Guild is a Council and Mentorship Archive — not a badge to chase. Its 13 Compendium entries are open to everyone, while Council service is by invitation and confirmation by existing Elders or Gussy & Grymm.',
            codexEntryIds: ['elder--navigating-elderhood-crone-sage-and-mage-archetypes', 'elder--grief-change-and-aging-as-sacred-transitions'],
            ezineArticleIds: [],
            reflectionPrompt: 'Who has modeled wise, humble elderhood in your life?',
          },
        ],
      },
      {
        tierLevel: 1,
        title: 'Mentorship, Consensus & Boundaries',
        summary: 'Core Elder Guild practices: listening without controlling, fair conflict care, and energy boundaries.',
        lessons: [
          {
            slug: 'holding-space-and-boundaries',
            title: 'Holding Space, Fair Conflict & Elder Energy Care',
            bodyMd: 'Wise elders listen without controlling outcomes, guide conflict calmly, and protect their own rest.',
            codexEntryIds: ['elder--holding-space-and-listening-without-controlling', 'elder--guiding-conflict-with-fairness-and-calm', 'elder--boundaries-and-energy-care-for-elders'],
            ezineArticleIds: [],
            reflectionPrompt: 'What is the difference between mentoring someone and trying to control their path?',
            quiz: [
              {
                question: 'How does someone join the Elder Guild Council?',
                choices: ['By clicking a self-serve rank button', 'Through lived service, mentorship, and confirmation by the Elder Council or Gussy & Grymm', 'By buying an add-on', 'Automatically after 7 days'],
                correctIndex: 1,
                explanation: 'Elder Council service is relational and confirmed by Elders or Gussy & Grymm — never a self-serve badge.',
              },
            ],
          },
        ],
      },
      {
        tierLevel: 2,
        title: 'Council Consensus & Reviewing Guild Advancement',
        summary: 'Support Guild Leaders, review advancement requests with kindness, and practice consensus.',
        lessons: [
          {
            slug: 'council-consensus',
            title: 'Council Consensus & Wise Stewardship',
            bodyMd: 'Practice consensus-building, welcoming feedback, and supporting Journeyman and Master candidates fairly.',
            codexEntryIds: ['elder--council-consensus-and-wise-stewardship', 'elder--mentoring-seekers-and-apprentices-with-humility'],
            ezineArticleIds: [],
            reflectionPrompt: 'How do you keep council decisions transparent, kind, and faithful to the Purple Door mission?',
          },
        ],
      },
      {
        tierLevel: 3,
        title: 'Elder Council Steward — Archiving for Future Generations',
        summary: 'Preserve recipes, stories, and lessons for future Purple Door members.',
        lessons: [
          {
            slug: 'archiving-wisdom',
            title: 'Archiving Stories, Recipes & Lessons for Those Who Come Next',
            bodyMd: 'Steward the living memory of the community so future Seekers inherit both practical craft and warm hospitality.',
            codexEntryIds: ['elder--archiving-recipes-stories-and-lessons-for-future-members', 'elder--council-consensus-and-wise-stewardship'],
            ezineArticleIds: [],
            reflectionPrompt: 'What single story, recipe, or piece of hard-won wisdom do you want preserved for future members?',
          },
        ],
      },
    ],
  },
]

// Validate all IDs and assign deterministic UUIDs
let tierCount = 0
let trackCount = 0
let lessonCount = 0
let quizCount = 0
const missingEntries = []
const missingZines = []

const enriched = GUILDS.map(g => {
  const tiers = g.tiers.map(t => {
    tierCount++
    return {
      id: stableUuid(g.guildId + ':tier:' + t.tierLevel),
      guildId: g.guildId,
      ...t,
    }
  })

  const tracks = g.tracks.map((tr, trIdx) => {
    trackCount++
    const trackId = stableUuid(g.guildId + ':track:' + tr.tierLevel + ':' + trIdx)
    const lessons = tr.lessons.map((l, lIdx) => {
      lessonCount++
      const lessonId = stableUuid(g.guildId + ':lesson:' + tr.tierLevel + ':' + l.slug)
      for (const cid of l.codexEntryIds || []) {
        if (!validEntryIds.has(cid)) missingEntries.push({ guild: g.guildId, lesson: l.slug, cid })
      }
      for (const zid of l.ezineArticleIds || []) {
        if (!validZineIds.has(zid)) missingZines.push({ guild: g.guildId, lesson: l.slug, zid })
      }
      const quiz = (l.quiz || []).map((q, qIdx) => {
        quizCount++
        return {
          id: stableUuid(g.guildId + ':quiz:' + l.slug + ':' + qIdx),
          lessonId,
          ...q,
        }
      })
      return {
        id: lessonId,
        trackId,
        slug: l.slug,
        title: l.title,
        bodyMd: l.bodyMd,
        codexEntryIds: l.codexEntryIds || [],
        ezineArticleIds: l.ezineArticleIds || [],
        reflectionPrompt: l.reflectionPrompt || null,
        isSafetyCheck: Boolean(l.isSafetyCheck),
        sortOrder: lIdx,
        quiz,
      }
    })
    return {
      id: trackId,
      guildId: g.guildId,
      tierLevel: tr.tierLevel,
      title: tr.title,
      summary: tr.summary,
      sortOrder: tr.tierLevel * 10 + trIdx,
      published: true,
      lessons,
    }
  })

  return {
    guildId: g.guildId,
    name: g.name,
    pilot: g.pilot,
    specialStructure: g.specialStructure,
    structureNote: g.structureNote,
    tiers,
    tracks,
  }
})

if (missingEntries.length || missingZines.length) {
  console.error('VALIDATION FAILED! Missing Codex or Zine IDs:')
  console.error({ missingEntries, missingZines })
  process.exit(1)
}

const outJson = {
  generatedAt: new Date().toISOString(),
  counts: { guilds: enriched.length, tiers: tierCount, tracks: trackCount, lessons: lessonCount, quizQuestions: quizCount },
  guilds: enriched,
}

fs.writeFileSync(path.join(ROOT, 'data/community/guild-curriculum.json'), JSON.stringify(outJson, null, 2) + '\n')

// Emit idempotent SQL seed migration
const sqlLines = [
  '-- Stage 3A: Idempotent Seed for All 16 Guild Education & Progression Tracks',
  '-- Generated by scripts/build-guild-curriculum.mjs from data/community/guild-curriculum.json.',
  '-- Strictly community-side only. Safe to re-run (ON CONFLICT DO UPDATE).',
  '',
  'begin;',
  '',
]

for (const g of enriched) {
  sqlLines.push('-- ' + g.name + ' (' + g.guildId + ')')
  for (const t of g.tiers) {
    sqlLines.push(
      'insert into public.guild_tiers (id, guild_id, tier_level, name, description, requires_leader_signoff) values (' +
        [sqlStr(t.id), sqlStr(t.guildId), t.tierLevel, sqlStr(t.name), sqlStr(t.description), t.requiresLeaderSignoff ? 'true' : 'false'].join(', ') +
        ') on conflict (guild_id, tier_level) do update set name = excluded.name, description = excluded.description, requires_leader_signoff = excluded.requires_leader_signoff;'
    )
  }
  for (const tr of g.tracks) {
    sqlLines.push(
      'insert into public.guild_tracks (id, guild_id, tier_level, title, summary, sort_order, published) values (' +
        [sqlStr(tr.id), sqlStr(tr.guildId), tr.tierLevel, sqlStr(tr.title), sqlStr(tr.summary), tr.sortOrder, 'true'].join(', ') +
        ') on conflict (id) do update set guild_id = excluded.guild_id, tier_level = excluded.tier_level, title = excluded.title, summary = excluded.summary, sort_order = excluded.sort_order, published = excluded.published;'
    )
    for (const l of tr.lessons) {
      sqlLines.push(
        'insert into public.guild_lessons (id, track_id, title, body_md, codex_entry_ids, ezine_article_ids, reflection_prompt, is_safety_check, sort_order) values (' +
          [sqlStr(l.id), sqlStr(l.trackId), sqlStr(l.title), sqlStr(l.bodyMd), sqlTextArr(l.codexEntryIds), sqlTextArr(l.ezineArticleIds), sqlStr(l.reflectionPrompt), l.isSafetyCheck ? 'true' : 'false', l.sortOrder].join(', ') +
          ') on conflict (id) do update set track_id = excluded.track_id, title = excluded.title, body_md = excluded.body_md, codex_entry_ids = excluded.codex_entry_ids, ezine_article_ids = excluded.ezine_article_ids, reflection_prompt = excluded.reflection_prompt, is_safety_check = excluded.is_safety_check, sort_order = excluded.sort_order;'
      )
      for (const q of l.quiz) {
        sqlLines.push(
          'insert into public.guild_quiz_questions (id, lesson_id, question, choices, correct_index, explanation) values (' +
            [sqlStr(q.id), sqlStr(q.lessonId), sqlStr(q.question), sqlStr(JSON.stringify(q.choices)) + '::jsonb', q.correctIndex, sqlStr(q.explanation)].join(', ') +
            ') on conflict (id) do update set lesson_id = excluded.lesson_id, question = excluded.question, choices = excluded.choices, correct_index = excluded.correct_index, explanation = excluded.explanation;'
        )
      }
    }
  }
  sqlLines.push('')
}

sqlLines.push('commit;', '')

fs.writeFileSync(
  path.join(ROOT, 'supabase/migrations/20261219190100_seed_guild_progression_16_guilds.sql'),
  sqlLines.join('\n')
)

console.log('Generated guild curriculum & seed:', outJson.counts)
