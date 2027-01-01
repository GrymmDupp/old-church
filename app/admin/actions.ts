'use server'

import { revalidatePath } from 'next/cache'
import { checkAdmin } from '@/lib/data/admin'
import { createBooking, moveStage, recordPayment, type NewBookingInput } from '@/lib/data/bookings'
import type { PaymentKind, PaymentMethod, Stage } from '@/lib/types/booking'

async function guard() {
  const a = await checkAdmin()
  return a.ok ? null : { ok: false as const, error: a.reason === 'signed_out' ? 'Please sign in.' : 'Admins only.' }
}

export async function createBookingAction(input: NewBookingInput) {
  const g = await guard(); if (g) return g
  const r = await createBooking(input)
  revalidatePath('/admin')
  return r.ok ? { ok: true as const, message: 'Booking created in ' + r.data.stage + '.' } : r
}

export async function recordPaymentAction(input: { bookingId: string; kind: PaymentKind; amount: number; method: PaymentMethod; reference?: string }) {
  const g = await guard(); if (g) return g
  const r = await recordPayment(input)
  revalidatePath('/admin')
  return r.ok ? { ok: true as const, message: 'Recorded ' + r.data.kind + ' · receipt ' + r.data.receiptNumber, paymentId: r.data.id } : r
}

export async function moveStageAction(bookingId: string, to: Stage, note?: string) {
  const g = await guard(); if (g) return g
  const r = await moveStage(bookingId, to, note)
  revalidatePath('/admin')
  if (!r.ok) return r
  return { ok: true as const, message: 'Moved to ' + to + '.' + (r.data.invite ? ' ' + r.data.invite : '') }
}
