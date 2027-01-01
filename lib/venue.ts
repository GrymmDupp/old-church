// Venue facts for the wedding side (dashboard, guest page, vendor page).
// CONFIRMED facts come from the public site only. Anything else is a PLACEHOLDER that the pages label as such,
// until the owner supplies the wording. Do not turn a placeholder into a fact by editing its text here without confirmation.
export const VENUE = {
  name: 'The Old Church with the Purple Door',
  address: '101 Main Street, Horton, MI 49246',
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('101 Main Street, Horton, MI 49246'),
  capacity: '36 to 50 guests',
  contactEmail: 'gussyandgrymm@gmail.com',
} as const

export type Placeholder = { key: string; label: string; text: string }
/** Not confirmed by the owner. Shown with a visible "To be confirmed" marker. */
export const PLACEHOLDERS: Record<'parking' | 'rules' | 'arrival' | 'loadIn' | 'vendorRules', Placeholder> = {
  parking: { key: 'parking', label: 'Parking', text: 'Parking details have not been confirmed yet. The church will add them here before your day.' },
  rules: { key: 'rules', label: 'House rules', text: 'House rules (decor, candles, confetti, alcohol, photography) have not been confirmed yet. The church will add them here before your day.' },
  arrival: { key: 'arrival', label: 'Arrival', text: 'Arrival and setup times will be confirmed with the church.' },
  loadIn: { key: 'loadIn', label: 'Load-in', text: 'Load-in window and where to unload have not been confirmed yet. Coordinate with the couple or the church.' },
  vendorRules: { key: 'vendorRules', label: 'Care of the building', text: 'Rules about the building (what may touch walls, floors, pews and windows) have not been confirmed yet.' },
}
