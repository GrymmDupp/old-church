// Walkable Sanctuary: hotspots, season/hemisphere, shelf privacy, station ring, Compendium shelf links.
// Usage: node supabase/tests/sanctuary-room.test.mjs
import {
  ROOM_HOTSPOTS,
  shortSpineTitle,
  STATION_ORDER,
  bosTitlesVisible,
  hotspotsForStyle,
  isRoomStation,
  northSeason,
  stepStation,
  windowSeason,
} from '../../lib/community/sanctuary/room.ts'
import fs from 'node:fs'
import { sanitizeSanctuaryPatch, DEFAULT_SANCTUARY_SETTINGS } from '../../lib/community/sanctuary/archetypes.ts'

let fail = 0
const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  -> ' + detail)); if (!ok) fail++ }

// Hotspots
for (const style of ['purple_door_house', 'nature_witch', 'kitchen_witch']) {
  const hs = ROOM_HOTSPOTS[style]
  const targets = hs.map(h => h.to).sort().join(',')
  check(style + ': hotspots reach all five stations', targets === 'altar,hearth,listening,shelf,window', targets)
  check(style + ': hotspots stay inside the plate and clear of the bottom bar', hs.every(h => h.x >= 8 && h.x <= 92 && h.y >= 8 && h.y <= 84))
  check(style + ': every hotspot has an accessible label', hs.every(h => /^Walk to /.test(h.label)))
}
check('styles have different layouts', JSON.stringify(ROOM_HOTSPOTS.purple_door_house.map(h => [h.x, h.y])) !== JSON.stringify(ROOM_HOTSPOTS.kitchen_witch.map(h => [h.x, h.y])))
check('kitchen witch bookshelves are a labelled stand-in', ROOM_HOTSPOTS.kitchen_witch.find(h => h.to === 'shelf').standIn === true)
check('kitchen witch hearth is painted (not a stand-in)', !ROOM_HOTSPOTS.kitchen_witch.find(h => h.to === 'hearth').standIn)
check('unknown style falls back to Old Church', hotspotsForStyle('hedge_witch') === ROOM_HOTSPOTS.purple_door_house)

// Station ring and legacy desk
check('pill order is Room, Bookshelves, Window, Altar, Hearth, Listening', STATION_ORDER.join(',') === 'overview,shelf,window,altar,hearth,listening')
check('legacy desk is a valid station', isRoomStation('desk'))
check('unknown hash is rejected', !isRoomStation('kitchen'))
check('right arrow from desk goes to Hearth', stepStation('desk', 1) === 'hearth')
check('left arrow from desk goes to Window', stepStation('desk', -1) === 'window')
check('arrows wrap around', stepStation('listening', 1) === 'overview' && stepStation('overview', -1) === 'listening')
check('saved desk viewpoint is preserved by settings validation', sanitizeSanctuaryPatch(DEFAULT_SANCTUARY_SETTINGS, { lastViewpoint: 'desk' }).lastViewpoint === 'desk')
check('hearth and listening can be saved', sanitizeSanctuaryPatch(DEFAULT_SANCTUARY_SETTINGS, { lastViewpoint: 'listening' }).lastViewpoint === 'listening')

check('spine title truncates on a word with an ellipsis', shortSpineTitle('Solstice Eve Candle & Mugwort Tea') === 'Solstice Eve…', shortSpineTitle('Solstice Eve Candle & Mugwort Tea'))
check('short spine titles are unchanged', shortSpineTitle('Rosemary') === 'Rosemary')
check('one long word still gets an ellipsis', shortSpineTitle('Supercalifragilisticexpialidocious').endsWith('…'))

// Seasons
check('Dec 25 north is winter', windowSeason({ localDate: '2026-12-25' }) === 'winter')
check('Dec 25 south is summer', windowSeason({ localDate: '2026-12-25', hemisphere: 'south' }) === 'summer')
check('July north is summer', windowSeason({ localDate: '2026-07-04', hemisphere: 'north' }) === 'summer')
check('July south is winter', windowSeason({ localDate: '2026-07-04', hemisphere: 'south' }) === 'winter')
check('April south is autumn', windowSeason({ localDate: '2026-04-10', hemisphere: 'south' }) === 'autumn')
check('October north is autumn', windowSeason({ localDate: '2026-10-10' }) === 'autumn')
check('solstice boundary: Dec 20 north still autumn', northSeason(12, 20) === 'autumn')
check('equinox boundary: Mar 20 north is spring', northSeason(3, 20) === 'spring')
check('pinned Yule shows winter even in southern July', windowSeason({ localDate: '2026-07-04', hemisphere: 'south', seasonalMode: 'pinned', seasonalPin: 'yule' }) === 'winter')
check('pinned Mabon shows autumn', windowSeason({ localDate: '2026-01-04', seasonalMode: 'pinned', seasonalPin: 'mabon' }) === 'autumn')
check('seasonal off still follows the Wheel', windowSeason({ localDate: '2026-05-01', seasonalMode: 'off' }) === 'spring')

// Privacy
const bosLock = { lockEnabled: true, lockScope: 'book_of_shadows_and_sanctuary' }
check('titles hidden before lock check', !bosTitlesVisible({ checked: false, serverLock: null, deviceLockEnabled: false, sessionUnlocked: false }))
check('titles shown when no lock', bosTitlesVisible({ checked: true, serverLock: { lockEnabled: false, lockScope: 'book_of_shadows_and_sanctuary' }, deviceLockEnabled: false, sessionUnlocked: false }))
check('titles hidden when BoS PIN lock is on and session locked', !bosTitlesVisible({ checked: true, serverLock: bosLock, deviceLockEnabled: false, sessionUnlocked: false }))
check('titles shown after unlocking', bosTitlesVisible({ checked: true, serverLock: bosLock, deviceLockEnabled: false, sessionUnlocked: true }))
check('titles hidden when device lock is on and session locked', !bosTitlesVisible({ checked: true, serverLock: null, deviceLockEnabled: true, sessionUnlocked: false }))

// Compendium shelf links: the page must use the shared lookup, and one sample per collection gives the canonical route
const pageSrc = fs.readFileSync(new URL('../../app/community/sanctuary/page.tsx', import.meta.url), 'utf8')
const linkSrc = fs.readFileSync(new URL('../../lib/community/sanctuary/shelf-links.ts', import.meta.url), 'utf8')
check('sanctuary page resolves shelf links through resolveCompendiumBookmark', pageSrc.includes('resolveCompendiumBookmark'))
check('shelf links use the Book of Shadows entry() lookup', /\bentry\(b\.targetId\)/.test(linkSrc) && linkSrc.includes("'/community/codex/' + e.collection + '/' + e.id"))
check('sanctuary page no longer guesses routes from id prefixes', !pageSrc.includes("startsWith('plant--')"))
const ENTRIES = JSON.parse(fs.readFileSync(new URL('../../data/community/codex/codex.json', import.meta.url), 'utf8')).entries
const collections = [...new Set(ENTRIES.filter(e => e.collection !== 'guilds').map(e => e.collection))]
const resolved = collections.map(c => {
  const sample = ENTRIES.find(e => e.collection === c)
  return { collection: c, href: '/community/codex/' + c + '/' + sample.id }
})
if (process.env.SANCTUARY_BASE_URL) {
  for (const r of resolved) {
    const res = await fetch(process.env.SANCTUARY_BASE_URL + r.href, { redirect: 'manual' })
    check('GET ' + r.href + ' returns 200', res.status === 200, String(res.status))
  }
} else {
  console.log('SKIP route status checks (set SANCTUARY_BASE_URL to a running local server)')
}

console.log(fail ? '\n' + fail + ' FAILED' : '\nAll sanctuary room checks passed')
process.exit(fail ? 1 : 0)
