import { page, H1, muted, link } from '@/components/community/ui'
import { WORD_OF_THE_DAY, CANVA_DAILY_SETS, wordOfTheDayFor } from '@/lib/community/canva-assets'
import WordOfTheDayExplorer from '@/components/community/WordOfTheDayExplorer'

export const dynamic = 'force-dynamic'

export default function WordOfTheDayPage({ searchParams }: { searchParams?: { word?: string } }) {
  const today = wordOfTheDayFor()
  const requested = searchParams?.word
  const initialSlug = requested && WORD_OF_THE_DAY.some(w => w.slug === requested) ? requested : today.entry.slug

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community" style={link}>Community</a> / Word of the Day
      </p>
      <H1>Word of the Day</H1>
      <p style={muted}>
        All {WORD_OF_THE_DAY.length} illustrated magical words from Gussy &amp; Grymm’s A–Z deck are waiting for you. You can flip each card to read its meaning, or enjoy Weekly Widdershins, Witchy Bingo, and the moonTime journal. Today’s word for {today.dateLabel} is <strong style={{ color: '#d4a496' }}>{today.entry.word}</strong>.
      </p>
      <WordOfTheDayExplorer words={WORD_OF_THE_DAY} todaySlug={initialSlug} dailySets={CANVA_DAILY_SETS} />
    </main>
  )
}
