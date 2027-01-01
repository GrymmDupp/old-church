// The 5 March 2027 community gatherings verified from primary Google Calendar (Dec 26, 2026 audit).
// Once migration 20261227140000_office_event_dashboard.sql is applied, public.community_events is the source of truth.
import type { CEvent } from './events'

const PLACE = 'The Old Church with the Purple Door, 101 Main St, Horton, MI'

export const MARCH_2027_GATHERINGS: (Omit<CEvent, 'conflicts'> & { googleEventId: string; startAt: string; endAt: string; body: string; imageUrl: string })[] = [
  {
    "id": "oce-2027-03-04-bond-fyre",
    "date": "2027-03-04",
    "title": "Bond Fyre: Pisces New Moon Communal Fire",
    "place": "The Old Church with the Purple Door, 101 Main St, Horton, MI",
    "startLabel": "5:30 PM",
    "endLabel": "7:30 PM",
    "summary": "Communal Bond Fyre gathering at sunset to honor the Pisces New Moon. Outdoors weather permitting; moved indoors otherwise.",
    "googleEventId": "h5ihl4vmvjrck2j1r13i291kto",
    "startAt": "2027-03-04T17:30:00-05:00",
    "endAt": "2027-03-04T19:30:00-05:00",
    "body": "Communal Bond Fyre gathering at sunset to honor the Pisces New Moon. Outdoors weather permitting; moved indoors otherwise.",
    "imageUrl": "/events/type-bond-fyre.jpg"
  },
  {
    "id": "oce-2027-03-11-wytch-craft",
    "date": "2027-03-10",
    "title": "WytchCraft Night",
    "place": "The Old Church with the Purple Door, 101 Main St, Horton, MI",
    "startLabel": "6:00 PM",
    "endLabel": "8:00 PM",
    "summary": "Weekly WytchCraft Night at The Old Church, Wednesdays 6:00 to 8:00 PM ET. Free, donations welcome. BYOC (bring your own craft), or use the shared supplies.",
    "googleEventId": "aue4qvjt45j6lg2sgvvcg7nd0s",
    "startAt": "2027-03-10T18:00:00-05:00",
    "endAt": "2027-03-10T20:00:00-05:00",
    "body": "Weekly WytchCraft Night at The Old Church, Wednesdays 6:00 to 8:00 PM ET. Free, donations welcome. BYOC (bring your own craft), or use the shared supplies.",
    "imageUrl": "/events/type-wytch-craft.jpg"
  },
  {
    "id": "oce-2027-03-21-ostara",
    "date": "2027-03-21",
    "title": "Wheel of the Year: Ostara Spring Equinox Gathering & Ceremony Fyre",
    "place": "The Old Church with the Purple Door, 101 Main St, Horton, MI",
    "startLabel": "12:00 PM",
    "endLabel": "8:00 PM",
    "summary": "Doors open at noon for Vernal Equinox balance rites, garden and seed blessings, Ostara Spring Awakening potluck, and the spring ceremony fyre.",
    "googleEventId": "97vmibauq315venlkovtvgndjs",
    "startAt": "2027-03-21T12:00:00-04:00",
    "endAt": "2027-03-21T20:00:00-04:00",
    "body": "Doors open at noon (12:00 PM) and conclude when the embers of the ceremony fyre turn black.\n\nPotluck Theme: Ostara Spring Awakening (fresh spring greens, egg dishes, sprouts, hot cross buns, floral honey cakes).\n\nRitual & Fellowship: Vernal Equinox balance rites, garden and seed blessings, and lighting the spring ceremony fyre.",
    "imageUrl": "/events/type-ostara.jpg"
  },
  {
    "id": "oce-2027-03-21-drum-sound",
    "date": "2027-03-21",
    "title": "Drum & Sound Meditation: Ostara Equinox Attunement",
    "place": "The Old Church with the Purple Door, 101 Main St, Horton, MI",
    "startLabel": "7:30 PM",
    "endLabel": "9:30 PM",
    "summary": "Monthly Drum & Sound Bath Meditation aligned with the Ostara Equinox season.",
    "googleEventId": "4gf62ch2d7qkse7mqsj2f5qnis",
    "startAt": "2027-03-21T19:30:00-04:00",
    "endAt": "2027-03-21T21:30:00-04:00",
    "body": "Monthly Drum & Sound Bath Meditation aligned with the Ostara Equinox season.",
    "imageUrl": "/events/type-drum-circle.jpg"
  },
  {
    "id": "oce-2027-03-22-bond-fyre",
    "date": "2027-03-22",
    "title": "Bond Fyre: Full Worm Moon Communal Fire",
    "place": "The Old Church with the Purple Door, 101 Main St, Horton, MI",
    "startLabel": "6:00 PM",
    "endLabel": "8:00 PM",
    "summary": "Communal Bond Fyre gathering at sunset to honor the Full Worm Moon. Outdoors weather permitting; moved indoors otherwise.",
    "googleEventId": "c27976f7fkh9sf0luau5puahkk",
    "startAt": "2027-03-22T18:00:00-04:00",
    "endAt": "2027-03-22T20:00:00-04:00",
    "body": "Communal Bond Fyre gathering at sunset to honor the Full Worm Moon. Outdoors weather permitting; moved indoors otherwise.",
    "imageUrl": "/events/type-bond-fyre.jpg"
  }
]
