import { redirect } from 'next/navigation'
export default function CorrespondencesRedirect({ searchParams }: { searchParams: { intention?: string } }) {
  const q = searchParams.intention ? '?intention=' + encodeURIComponent(searchParams.intention) : ''
  redirect('/community/intentions' + q)
}
