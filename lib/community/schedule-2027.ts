// 2027 recurring community schedule: weekly Wednesday WytchCraft Night and the dated
// 2027 Soul Care Sundays from the "2027 Soul Care Sunday Food Bar Schedule" sheet.
// Used by the static event list (home page "Coming up" and the database fallback).
// The same rows are stored in public.community_events, which /community/events reads.

export type Schedule2027Event = {
  id: string
  date: string
  title: string
  place: string
  startLabel: string
  endLabel: string
  summary: string
  body: string
  imageUrl: string
  series: 'soul-care' | 'wytch-craft' | 'wheel-of-the-year'
}

const PLACE = 'The Old Church with the Purple Door, 101 Main St, Horton, MI'

export const WYTCHCRAFT_RHYTHM = 'Every Wednesday, 6:00 to 8:00 PM ET'
export const WYTCHCRAFT_COST = 'Free, donations welcome'
export const WYTCHCRAFT_BRING = 'BYOC (bring your own craft), or use the shared supplies'
export const WYTCHCRAFT_SUMMARY =
  'Weekly WytchCraft Night at The Old Church, Wednesdays 6:00 to 8:00 PM ET. Free, donations welcome. BYOC (bring your own craft), or use the shared supplies.'
export const WYTCHCRAFT_BODY = [
  'Join us for WytchCraft Night at The Old Church. Every Wednesday from 6:00 to 8:00 PM ET, starting January 6, 2027, we spend a cozy evening crafting, sharing seasonal folk traditions, and making alongside fellow makers in community.',
  'WytchCraft Night is free, and donations are welcome. BYOC (bring your own craft), or use the shared supplies. Bring your curiosity, settle in at the craft tables, and leave with something handmade and a little more magic in your week.',
].join('\n\n')

/** Existing rows that were the old 2nd-Thursday nights. Their ids are kept so saved RSVPs stay attached. */
const WYTCHCRAFT_LEGACY_IDS: Record<string, string> = {
  '2027-01-13': 'oc-2027-01-14-wytch-craft',
  '2027-02-10': 'oc-2027-02-11-wytch-craft',
  '2027-03-10': 'oce-2027-03-11-wytch-craft',
}

function addDays(date: string, n: number): string {
  const d = new Date(date + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const WYTCHCRAFT_2027: Schedule2027Event[] = (() => {
  const out: Schedule2027Event[] = []
  for (let date = '2027-01-06'; date <= '2027-12-29'; date = addDays(date, 7)) {
    out.push({
      id: WYTCHCRAFT_LEGACY_IDS[date] ?? 'oc-' + date + '-wytch-craft',
      date,
      title: 'WytchCraft Night',
      place: PLACE,
      startLabel: '6:00 PM',
      endLabel: '8:00 PM',
      summary: WYTCHCRAFT_SUMMARY,
      body: WYTCHCRAFT_BODY,
      imageUrl: '/events/type-wytch-craft.jpg',
      series: 'wytch-craft',
    })
  }
  return out
})()

type SoulRow = { date: string; type: string; theme: string; anchor: string; guests: string; note?: string }

/** Transcribed from the 2027 Schedule tab of the Food Bar Schedule sheet. */
export const SOUL_CARE_2027_SHEET: SoulRow[] = [
  {
    "date": "2027-01-03",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-01-10",
    "type": "Supper",
    "theme": "Baked Potato Bar",
    "anchor": "Baked potatoes + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Toppings (cheese, butter, sour cream, chili, chives, bacon), sides, or drinks"
  },
  {
    "date": "2027-01-17",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-01-24",
    "type": "Supper",
    "theme": "Chili Bar",
    "anchor": "Chili + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Toppings (cheese, sour cream, onions, chips), cornbread, sides, or drinks"
  },
  {
    "date": "2027-01-31",
    "type": "Ceremony Day",
    "theme": "Imbolc Quickening Feast (Potluck)",
    "anchor": "None (celebration-themed potluck)",
    "guests": "Dairy, artisan cheeses, seeded hearth breads, white winter soups, herbal milk & honey"
  },
  {
    "date": "2027-02-07",
    "type": "Supper",
    "theme": "Nacho Bar",
    "anchor": "Chips & nacho cheese/base + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Toppings (jalapeños, salsa, guac, sour cream, olives, meat/beans), dips, sides, or drinks"
  },
  {
    "date": "2027-02-14",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-02-21",
    "type": "Supper",
    "theme": "Soup & Grilled Cheese Bar",
    "anchor": "Soup + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Breads, cheeses, spreads, sides, or drinks"
  },
  {
    "date": "2027-02-28",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-03-07",
    "type": "Supper",
    "theme": "Burrito Bar",
    "anchor": "Tortillas & main filling base + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Toppings, salsa, rice/beans, guac, sides, or drinks"
  },
  {
    "date": "2027-03-14",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-03-21",
    "type": "Ceremony Day",
    "theme": "Ostara Spring Awakening (Potluck)",
    "anchor": "None (celebration-themed potluck)",
    "guests": "Fresh spring greens, egg dishes, sprouts, hot cross buns, floral honey cakes"
  },
  {
    "date": "2027-03-28",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-04-04",
    "type": "Supper",
    "theme": "Taco Bar",
    "anchor": "Seasoned filling & taco shells + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Toppings (lettuce, tomato, cheese, salsa, sour cream), sides, or drinks"
  },
  {
    "date": "2027-04-11",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-04-18",
    "type": "Supper",
    "theme": "Pasta / Spaghetti Bar",
    "anchor": "Pasta & marinara sauce + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Extra sauces, meatballs, parmesan, garlic bread, salad, or drinks"
  },
  {
    "date": "2027-04-25",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-05-02",
    "type": "Ceremony Day",
    "theme": "Beltane Fires & Blossom Feast (Potluck)",
    "anchor": "None (celebration-themed potluck)",
    "guests": "Berry tarts, edible flowers, honey oatcakes, fresh cheeses, sweet ciders"
  },
  {
    "date": "2027-05-09",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-05-16",
    "type": "Supper",
    "theme": "Mac & Cheese Bar",
    "anchor": "Creamy baked mac & cheese + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Toppings (bacon, broccoli, buffalo chicken, breadcrumbs, jalapeños), sides, or drinks"
  },
  {
    "date": "2027-05-23",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-05-30",
    "type": "Supper",
    "theme": "Sub / Hoagie Bar",
    "anchor": "Sub rolls & sliced meats/cheeses + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Condiments, lettuce/tomato/onions, pickles, chips, sides, or drinks"
  },
  {
    "date": "2027-06-06",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-06-13",
    "type": "Supper",
    "theme": "Salad Bar",
    "anchor": "Mixed greens & base protein + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Veggies, cheeses, nuts/seeds, dressings, breads, sides, or drinks"
  },
  {
    "date": "2027-06-20",
    "type": "Ceremony Day",
    "theme": "Litha Solstice Bounty (Potluck)",
    "anchor": "None (celebration-themed potluck)",
    "guests": "Summer berries, stone fruits, grilled garden produce, honey cakes, infused sun teas"
  },
  {
    "date": "2027-06-27",
    "type": "Supper",
    "theme": "Hotdog Bar",
    "anchor": "Hotdogs & buns + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Toppings (chili, cheese, kraut, relish, onions, mustard), chips, sides, or drinks"
  },
  {
    "date": "2027-07-04",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-07-11",
    "type": "Supper",
    "theme": "Slider Bar",
    "anchor": "Slider buns & burger/pulled pork base + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Cheeses, sauces, slaw, pickles, chips, sides, or drinks"
  },
  {
    "date": "2027-07-18",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-07-25",
    "type": "Supper",
    "theme": "Gyro / Pita Bar",
    "anchor": "Warm pitas & seasoned gyro/chicken base + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Tzatziki, feta, cucumbers, tomatoes, olives, hummus, sides, or drinks"
  },
  {
    "date": "2027-08-01",
    "type": "Ceremony Day",
    "theme": "Lughnasadh (Lammas) First Harvest Feast (Potluck)",
    "anchor": "None (celebration-themed potluck)",
    "guests": "Fresh-baked artisan loaves, sweet corn, berry crumbles, roasted grains, local craft cider"
  },
  {
    "date": "2027-08-08",
    "type": "Supper",
    "theme": "Flatbread / Personal Pizza Bar",
    "anchor": "Flatbreads/crusts & red sauce + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Cheeses, meats, veggies, basil, salads, sides, or drinks"
  },
  {
    "date": "2027-08-15",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-08-22",
    "type": "Supper",
    "theme": "Quesadilla Bar",
    "anchor": "Tortillas & cheese/filling base + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Salsas, sour cream, guac, veggies, chips, sides, or drinks"
  },
  {
    "date": "2027-08-29",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-09-05",
    "type": "Supper",
    "theme": "Grain / Rice Bowl Bar",
    "anchor": "Seasoned rice & grain base + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Roasted veggies, proteins, sauces, herbs, toppings, sides, or drinks"
  },
  {
    "date": "2027-09-12",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-09-19",
    "type": "Supper",
    "theme": "Waffle / Brinner Bar",
    "anchor": "Waffles & scrambled eggs base + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Syrups, berries, whipped cream, bacon/sausage, pastries, or drinks"
  },
  {
    "date": "2027-09-26",
    "type": "Ceremony Day",
    "theme": "Mabon Autumn Equinox Feast (Potluck)",
    "anchor": "None (celebration-themed potluck)",
    "guests": "Apple crumbles, roasted squash, root soups, mulled cider, hearty grain dishes"
  },
  {
    "date": "2027-10-03",
    "type": "Supper",
    "theme": "Ramen / Noodle Bowl Bar",
    "anchor": "Hot broth & cooked noodles + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Soft-boiled eggs, scallions, veggies, proteins, chili oil, sides, or drinks"
  },
  {
    "date": "2027-10-10",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-10-17",
    "type": "Supper",
    "theme": "Baked Potato Bar",
    "anchor": "Baked potatoes + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Toppings (cheese, butter, sour cream, chili, chives, bacon), sides, or drinks"
  },
  {
    "date": "2027-10-24",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-10-31",
    "type": "Ceremony Day",
    "theme": "Samhain Ancestor Feast (Potluck)",
    "anchor": "None (celebration-themed potluck)",
    "guests": "Ancestor recipes, root vegetables, dark breads, squash, cider, soul cakes"
  },
  {
    "date": "2027-11-07",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-11-14",
    "type": "Supper",
    "theme": "Chili Bar",
    "anchor": "Chili + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Toppings, cornbread, crackers, cheese, sour cream, sides, or drinks"
  },
  {
    "date": "2027-11-21",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-11-28",
    "type": "Supper",
    "theme": "Biscuit & Gravy Bar",
    "anchor": "Warm biscuits & gravy + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Eggs, breakfast meats, jams/honey, fruit, hashbrowns, or drinks"
  },
  {
    "date": "2027-12-05",
    "type": "Brunch",
    "theme": "All-Potluck Brunch",
    "anchor": "Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Bring what you want to share (no food theme)"
  },
  {
    "date": "2027-12-12",
    "type": "Supper",
    "theme": "Soup & Grilled Cheese Bar",
    "anchor": "Soup + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Breads, cheeses, spreads, crackers, sides, or drinks"
  },
  {
    "date": "2027-12-19",
    "type": "Ceremony Day",
    "theme": "Yule / Winter Solstice Feast (Potluck)",
    "anchor": "None (celebration-themed potluck)",
    "guests": "Evergreen-season roasts, spiced breads, wassail/cider, cookies, hearty winter dishes"
  },
  {
    "date": "2027-12-26",
    "type": "Supper",
    "theme": "Nacho Bar",
    "anchor": "Chips & nacho cheese/base + Full Coffee, Tea & Hot Cocoa Bar",
    "guests": "Toppings, dips, holiday leftovers remix, sides, or drinks"
  }
]

const DRINKS = 'Full Coffee, Tea & Hot Cocoa Bar'

function cleanAnchor(a: string): string {
  return a.replace(/\s*\+\s*Full Coffee, Tea & Hot Cocoa Bar\s*$/i, '').trim()
}

export const SOUL_CARE_2027: Schedule2027Event[] = SOUL_CARE_2027_SHEET.filter(r => r.type !== 'Ceremony Day').map(r => {
  const brunch = r.type === 'Brunch'
  const title = brunch ? 'Soul Care Sunday Brunch' : 'Soul Care Sunday Supper: ' + r.theme
  const summary = brunch
    ? 'Soul Care Sunday Brunch, 12:00 to 2:00 PM. Open potluck: bring what you want to share. ' + DRINKS + ' provided by The Old Church.'
    : 'Soul Care Sunday Supper, 5:00 to 7:00 PM. ' + r.theme + ': The Old Church provides ' + cleanAnchor(r.anchor).toLowerCase() + ', plus the ' + DRINKS + '.'
  const body = brunch
    ? [
        'Soul Care Sunday Brunch, 12:00 to 2:00 PM. An open potluck: bring what you want to share, no food theme.',
        'The Old Church provides a ' + DRINKS + '.',
        'Sign up under "What I\'m Bringing to the Table" below so everyone can see what is coming.',
      ].join('\n\n')
    : [
        'Soul Care Sunday Supper, 5:00 to 7:00 PM. Tonight\'s rotating food bar: ' + r.theme + '.',
        'The Old Church provides ' + cleanAnchor(r.anchor).toLowerCase() + ', plus the ' + DRINKS + '.',
        'Guests bring: ' + r.guests + '.',
        'Sign up under "What I\'m Bringing to the Table" below so everyone can see what is coming.',
      ].join('\n\n')
  return {
    id: 'oc-' + r.date + '-soul-care',
    date: r.date,
    title,
    place: PLACE,
    startLabel: brunch ? '12:00 PM' : '5:00 PM',
    endLabel: brunch ? '2:00 PM' : '7:00 PM',
    summary,
    body,
    imageUrl: '/events/type-soul-care.jpg',
    series: 'soul-care' as const,
  }
})

/** Ceremony Days already stored as Wheel of the Year gatherings; never duplicated here. */
export const CEREMONY_DAYS_ALREADY_LISTED = ['2027-01-31', '2027-03-21']

const CEREMONY_ART: Record<string, string> = {
  '2027-12-19': '/events/type-yule.jpg',
}

/** Ceremony Days from the sheet that the events list does not have yet. Noon to 8:00 PM, themed potluck, no food bar. */
export const CEREMONY_DAYS_2027: Schedule2027Event[] = SOUL_CARE_2027_SHEET
  .filter(r => r.type === 'Ceremony Day' && !CEREMONY_DAYS_ALREADY_LISTED.includes(r.date))
  .map(r => {
    const theme = r.theme.replace(/\s*\(Potluck\)\s*$/i, '')
    return {
      id: 'oc-' + r.date + '-ceremony-day',
      date: r.date,
      title: 'Wheel of the Year: ' + theme,
      place: PLACE,
      startLabel: '12:00 PM',
      endLabel: '8:00 PM',
      summary: 'Ceremony Day, Noon to 8:00 PM. Celebration-themed potluck: ' + theme + '. The rotating food bar is skipped on Ceremony Days.',
      body: [
        'Ceremony Day, Noon to 8:00 PM. Doors open at noon.',
        'Potluck theme: ' + theme + '. Guests bring: ' + r.guests + '.',
        'Ceremony Days are a celebration-themed potluck, so the rotating food bar is skipped.',
      ].join('\n\n'),
      imageUrl: CEREMONY_ART[r.date] ?? '/events/type-wheel-of-the-year.jpg',
      series: 'wheel-of-the-year' as const,
    }
  })

export const SCHEDULE_2027: Schedule2027Event[] = [...WYTCHCRAFT_2027, ...SOUL_CARE_2027, ...CEREMONY_DAYS_2027]
