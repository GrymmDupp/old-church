import { redirect } from 'next/navigation'
import { getViewer, canUseCodex } from '@/lib/data/community'
import {
  getPlanner2027Entitlement,
  getPlannerEntry,
  getPlannerLetter,
  listPlannerMonths,
} from '@/lib/data/planner-2027'
import { defaultPlannerDateForToday } from '@/lib/planner-2027/data'
import PlannerLockedPreview from '@/components/community/planner-2027/PlannerLockedPreview'
import PlannerWorkspace from '@/components/community/planner-2027/PlannerWorkspace'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '2027 Daily Majickal Planner — The Old Church with the Purple Door',
}

export default async function Planner2027Page() {
  const v = await getViewer()
  if (v.kind === 'signed_out') redirect('/login')
  if (!canUseCodex(v)) redirect('/community')

  const entitlement = await getPlanner2027Entitlement(v)
  if (!entitlement.unlocked) {
    return <PlannerLockedPreview />
  }

  const initialDate = defaultPlannerDateForToday()
  const [initialLetter, initialMonths, initialEntry] = await Promise.all([
    getPlannerLetter(v),
    listPlannerMonths(v),
    getPlannerEntry(v, initialDate),
  ])

  return (
    <PlannerWorkspace
      entitlement={entitlement}
      initialDate={initialDate}
      initialLetter={initialLetter}
      initialMonths={initialMonths}
      initialEntry={initialEntry}
    />
  )
}
