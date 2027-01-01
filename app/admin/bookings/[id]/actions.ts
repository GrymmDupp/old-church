'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { checkAdmin } from '@/lib/data/admin'
import { addVendor } from '@/lib/data/vendors'
import { uploadBookingDocument } from '@/lib/data/documents'

export async function addVendorAction(form: FormData) {
  const bookingId = String(form.get('bookingId') ?? '')
  const back = '/admin/bookings/' + bookingId
  if (!(await checkAdmin()).ok) redirect(back + '?msg=' + encodeURIComponent('Admins only.'))
  const r = await addVendor({
    bookingId, name: String(form.get('name') ?? ''), role: String(form.get('role') ?? ''), email: String(form.get('email') ?? ''),
    notes: String(form.get('notes') ?? ''), linkToCommunityAccount: form.get('link') === 'on',
  })
  revalidatePath(back)
  redirect(back + '?msg=' + encodeURIComponent(r.message))
}

export async function uploadDocumentAction(form: FormData) {
  const bookingId = String(form.get('bookingId') ?? '')
  const back = '/admin/bookings/' + bookingId
  if (!(await checkAdmin()).ok) redirect(back + '?msg=' + encodeURIComponent('Admins only.'))
  const r = await uploadBookingDocument(bookingId, form)
  revalidatePath(back)
  redirect(back + '?msg=' + encodeURIComponent(r.message))
}
