import { NextResponse } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { buildGlossary } from '@/lib/community/glossarium'
import { publishedCompendiumEntries } from '@/lib/data/compendium-generated'

export const dynamic = 'force-dynamic'

export async function GET() {
  const viewer = await getViewer()
  if (!canUseCodex(viewer)) return NextResponse.json({ message: 'Please sign in to open the Glossarium.' }, { status: 403 })
  const entries = buildGlossary(await publishedCompendiumEntries())
  return NextResponse.json(entries, { headers: { 'Cache-Control': 'private, no-store' } })
}
