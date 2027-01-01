import { redirect } from 'next/navigation'

export default function JournalRedirectPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>
}) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(searchParams ?? {})) {
    if (typeof v === 'string') qs.set(k, v)
  }
  const suffix = qs.toString()
  redirect('/community/book-of-shadows' + (suffix ? '?' + suffix : ''))
}
