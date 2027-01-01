import { redirect } from 'next/navigation'
export const dynamic = 'force-dynamic'
export default function AdminShopRedirect() {
  redirect('/beyond-the-veil/admin')
}
