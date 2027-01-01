// Static 2027 sky events. Dates are local calendar dates for the peak night or eclipse day.
//
// Meteor shower peak nights for 2027 are taken from the 2027 meteor shower calendar
// at https://www.skyg.com/2027-meteor-shower-calendar/ which cites the International
// Meteor Organization 2027 calendar and EarthSky peak times:
// Quadrantids January 3-4, Lyrids April 21-22, Eta Aquariids May 5-6,
// Perseids August 12-13, Orionids October 21, Leonids November 17-18,
// Geminids December 13-14.
//
// Eclipses are from NASA GSFC, "Eclipses During 2027":
// https://eclipse.gsfc.nasa.gov/OH/OH2027.html
// Annular solar eclipse February 6, penumbral lunar eclipse February 20 (greatest 23:13 UT),
// penumbral lunar eclipse July 18 (greatest 16:03 UT), total solar eclipse August 2,
// penumbral lunar eclipse August 17 (greatest 07:14 UT).
// Lunar dates below are the America/Detroit calendar date of greatest eclipse.

export interface MeteorPeak {
  name: string
  dates: string[]
}

export interface EclipseDay {
  date: string
  kind: 'lunar' | 'solar'
  name: string
}

export const METEOR_PEAKS_2027: MeteorPeak[] = [
  { name: 'Quadrantids', dates: ['2027-01-03', '2027-01-04'] },
  { name: 'Lyrids', dates: ['2027-04-21', '2027-04-22'] },
  { name: 'Eta Aquariids', dates: ['2027-05-05', '2027-05-06'] },
  { name: 'Perseids', dates: ['2027-08-12', '2027-08-13'] },
  { name: 'Orionids', dates: ['2027-10-21', '2027-10-22'] },
  { name: 'Leonids', dates: ['2027-11-17', '2027-11-18'] },
  { name: 'Geminids', dates: ['2027-12-13', '2027-12-14'] },
]

export const ECLIPSES_2027: EclipseDay[] = [
  { date: '2027-02-06', kind: 'solar', name: 'annular solar eclipse' },
  { date: '2027-02-20', kind: 'lunar', name: 'penumbral lunar eclipse' },
  { date: '2027-07-18', kind: 'lunar', name: 'penumbral lunar eclipse' },
  { date: '2027-08-02', kind: 'solar', name: 'total solar eclipse' },
  { date: '2027-08-17', kind: 'lunar', name: 'penumbral lunar eclipse' },
]

export function meteorOn(localDate: string): string | null {
  return METEOR_PEAKS_2027.find(m => m.dates.includes(localDate))?.name ?? null
}

export function eclipseOn(localDate: string): EclipseDay | null {
  return ECLIPSES_2027.find(e => e.date === localDate) ?? null
}
