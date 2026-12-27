import { Card, muted, link } from '@/components/community/ui'
import { wordOfTheDayFor, WORD_OF_THE_DAY } from '@/lib/community/canva-assets'

export default function WordOfTheDayCard() {
  const { entry, dateLabel } = wordOfTheDayFor()
  return (
    <Card style={{ borderColor: '#d4a496', background: 'linear-gradient(135deg, #2a1531 0%, #36203e 100%)' }}>
      <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
        <a href={'/community/word-of-the-day?word=' + encodeURIComponent(entry.slug)} style={{ flex: '0 0 180px', maxWidth: '100%' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={entry.wordCard}
            alt={entry.word}
            width={180}
            height={151}
            style={{ display: 'block', width: '100%', maxWidth: 180, height: 'auto', borderRadius: 'var(--radius)', border: '1px solid #d4a49666' }}
          />
        </a>
        <div style={{ flex: '1 1 260px', minWidth: 220 }}>
          <div style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 1.2, color: '#d4a496', fontWeight: 600 }}>
            Word of the Day · {dateLabel}
          </div>
          <h3 style={{ margin: '6px 0 6px', fontSize: 26, color: '#fcf4f3' }}>{entry.word}</h3>
          <p style={{ margin: '0 0 12px', color: '#e8dde9', lineHeight: 1.5 }}>{entry.definition}</p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <a
              href={'/community/word-of-the-day?word=' + encodeURIComponent(entry.slug)}
              style={{
                display: 'inline-block',
                padding: '7px 14px',
                borderRadius: 'var(--radius)',
                background: '#8f5b52',
                color: '#fcf4f3',
                fontWeight: 600,
                fontSize: 14,
                textDecoration: 'none',
              }}
            >
              View Card &amp; Definition →
            </a>
            <a href="/community/word-of-the-day" style={{ ...link, fontSize: 14 }}>
              Browse all {WORD_OF_THE_DAY.length} words
            </a>
          </div>
          <div style={{ ...muted, fontSize: 12, marginTop: 8 }}>
            Also inside: Weekly Widdershins, Witchy Bingo &amp; moonTime Journal.
          </div>
        </div>
      </div>
    </Card>
  )
}
