import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default function Planner2027Redirect({ searchParams }: { searchParams?: { date?: string } }) {
  const date = searchParams?.date
  redirect(date ? '/community/planner?date=' + encodeURIComponent(date) : '/community/planner')
}
