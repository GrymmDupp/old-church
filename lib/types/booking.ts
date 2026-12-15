export type Booking = {
  id: string
  coupleNames: string
  primaryEmail: string
  primaryPhone: string
  eventDate: string
  ceremonyTime: string
  eventType: string
  packageTier: string
  baseRate: number
  depositPaid: number
  balanceDue: number
  stage: 'booking' | 'consultation' | 'documents' | 'final' | 'day-of' | 'complete'
  receptionHold: boolean
  notes: string
  shareToken: string
  createdAt: string
}

export type GuestUpload = {
  id: string
  bookingId: string
  uploaderName: string
  photoUrl: string
  caption: string
  uploadedAt: string
}
