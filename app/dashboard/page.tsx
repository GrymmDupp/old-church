'use client'

import { useState } from 'react'
import type { Booking } from '@/lib/types/booking'

// Mock data for prototype — replace with Supabase queries
const MOCK_BOOKING: Booking = {
  id: 'demo-001',
  coupleNames: 'Alex & Jordan',
  primaryEmail: 'couple@example.com',
  primaryPhone: '517-555-0123',
  eventDate: '2027-06-15',
  ceremonyTime: '4:00 PM',
  eventType: 'Wedding',
  packageTier: 'Intimate Chapel',
  baseRate: 650,
  depositPaid: 100,
  balanceDue: 550,
  stage: 'consultation',
  receptionHold: true,
  notes: 'Stained glass focus, floating candles discussed',
  shareToken: 'guest-demo-abc123',
  createdAt: '2026-12-01'
}

export default function CoupleDashboard() {
  const [booking] = useState<Booking>(MOCK_BOOKING)

  return (
    <main style={{ fontFamily: 'Georgia, serif', maxWidth: 900, margin: '0 auto', padding: '40px 20px', color: '#2c1810' }}>
      <header style={{ marginBottom: 32 }}>
        <h1 style={{ color: '#4a1942', margin: 0 }}>Your Day at the Church</h1>
        <p style={{ margin: '8px 0 0', fontSize: 18 }}>{booking.coupleNames}</p>
      </header>

      <section style={{ background: '#faf8f5', padding: 24, borderRadius: 8, marginBottom: 24, border: '1px solid #e8e0d8' }}>
        <h2 style={{ marginTop: 0, color: '#4a1942' }}>Event Details</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div><strong>Date:</strong> {booking.eventDate}</div>
          <div><strong>Ceremony:</strong> {booking.ceremonyTime}</div>
          <div><strong>Type:</strong> {booking.eventType}</div>
          <div><strong>Package:</strong> {booking.packageTier}</div>
          <div><strong>Balance due:</strong> ${booking.balanceDue}</div>
          <div><strong>Stage:</strong> {booking.stage}</div>
        </div>
      </section>

      <section style={{ background: '#faf8f5', padding: 24, borderRadius: 8, marginBottom: 24, border: '1px solid #e8e0d8' }}>
        <h2 style={{ marginTop: 0, color: '#4a1942' }}>Venue Timeline</h2>
        <ul style={{ lineHeight: 1.8 }}>
          <li>Arrival & setup window</li>
          <li>Ceremony start: {booking.ceremonyTime}</li>
          <li>Signing & photos</li>
          {booking.receptionHold && <li>Optional reception block (confirm 10 days prior)</li>}
        </ul>
        <p style={{ fontSize: 14, color: '#666' }}>Full day-of schedule will be refined after consultation.</p>
      </section>

      <section style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <a href={`/guest/${booking.shareToken}`} style={{ background: '#4a1942', color: '#fff', padding: '12px 24px', borderRadius: 6, textDecoration: 'none' }}>
          Guest Share Link
        </a>
        <a href={`/vendor/${booking.shareToken}`} style={{ background: '#2c1810', color: '#f0e6d3', padding: '12px 24px', borderRadius: 6, textDecoration: 'none' }}>
          Vendor View
        </a>
      </section>

      <p style={{ marginTop: 32, fontSize: 14, color: '#666' }}>
        This is your private view for coordinating time at The Old Church with the Purple Door. Not a general wedding planner.
      </p>
    </main>
  )
}
