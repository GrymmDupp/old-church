import { page, H1, H2, Card, muted, link, btn, input, card } from '@/components/community/ui'
import { listAltarCandles, CANDLE_COLORS, CANDLE_INTENTIONS } from '@/lib/data/pagan-features'
import { lightCandleAction, extinguishCandleAction, reportCandleAction } from '../pagan-actions'
import ReactionBar from '@/components/community/social/ReactionBar'
import CommentThread from '@/components/community/social/CommentThread'

export const dynamic = 'force-dynamic'

const colorHex = Object.fromEntries(CANDLE_COLORS.map(c => [c.value, c.hex]))
const intentionLabel = Object.fromEntries(CANDLE_INTENTIONS.map(i => [i.value, i.label]))

export default async function AltarPage({ searchParams }: { searchParams: { lit?: string; reported?: string; error?: string } }) {
  const { candles, myActiveCount } = await listAltarCandles()

  return (
    <main style={page}>
      <p style={muted}><a href="/community" style={link}>Community Home</a> / Community Altar</p>
      <H1>Community Altar</H1>
      <p style={muted}>
        Light a candle for healing, gratitude, remembrance, blessing, or the turning season.
        Each candle glows for seven days and is visible only to community members. You’re always welcome to light a candle without showing your name.
      </p>

      {searchParams.lit ? (
        <Card style={{ borderColor: 'var(--accent)', background: 'var(--raised)' }}>
          Your candle has been lit on the Community Altar.
        </Card>
      ) : null}
      {searchParams.reported ? (
        <Card style={{ borderColor: 'var(--warn)', background: 'var(--raised)' }}>
          Thank you — that report has been sent to Grymm &amp; Gussy for review.
        </Card>
      ) : null}
      {searchParams.error ? (
        <Card style={{ borderColor: 'var(--danger)', background: 'var(--raised)', color: 'var(--danger)' }}>
          {searchParams.error}
        </Card>
      ) : null}

      <form action={lightCandleAction} style={{ ...card, display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
          <strong>Light a candle</strong>
          <span style={muted}>{myActiveCount} of 3 active candles lit</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
          <label style={{ display: 'grid', gap: 4, fontSize: 14 }}>
            Intention
            <select name="intentionType" defaultValue="blessing" style={input}>
              {CANDLE_INTENTIONS.map(i => <option key={i.value} value={i.value}>{i.label}</option>)}
            </select>
          </label>
          <label style={{ display: 'grid', gap: 4, fontSize: 14 }}>
            Candle color
            <select name="candleColor" defaultValue="gold" style={input}>
              {CANDLE_COLORS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </label>
        </div>

        <label style={{ display: 'grid', gap: 4, fontSize: 14 }}>
          Short intention or dedication (optional, max 280 characters)
          <textarea
            name="message"
            rows={2}
            maxLength={280}
            placeholder="May this light bring warmth and peace…"
            style={{ ...input, resize: 'vertical' }}
          />
        </label>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
          <input type="checkbox" name="isAnonymous" />
          Light anonymously (hide my display name)
        </label>

        <div>
          <button type="submit" disabled={myActiveCount >= 3} style={{ ...btn, opacity: myActiveCount >= 3 ? 0.5 : 1 }}>
            🕯️ Light candle
          </button>
          {myActiveCount >= 3 ? (
            <span style={{ ...muted, marginLeft: 10, fontSize: 13 }}>
              To light another candle, first extinguish one of the candles you already have burning.
            </span>
          ) : null}
        </div>
      </form>

      <H2>Lit Candles ({candles.length})</H2>
      {candles.length === 0 ? (
        <p style={muted}>The altar is quiet right now. You’re welcome to light the first candle.</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
          {candles.map(c => {
            const hex = colorHex[c.candleColor] ?? '#d4a64a'
            return (
              <Card key={c.id} style={{ marginBottom: 0, display: 'flex', flexDirection: 'column', gap: 8, opacity: c.hidden ? 0.7 : 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: 18,
                      height: 28,
                      borderRadius: '4px 4px 2px 2px',
                      background: hex,
                      border: '1px solid var(--line)',
                      boxShadow: '0 -4px 10px rgba(240, 196, 90, 0.55)',
                      flexShrink: 0,
                    }}
                  />
                  <div>
                    <strong style={{ fontSize: 15 }}>{intentionLabel[c.intentionType] ?? c.intentionType}</strong>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      {c.isAnonymous ? 'Anonymous' : (c.displayName || 'Community member')} · {c.candleColor} candle
                    </div>
                  </div>
                </div>

                {c.hidden ? (
                  <p style={{ fontSize: 13, color: 'var(--warn)', margin: 0 }}>
                    Hidden by moderators{c.hiddenReason ? ': ' + c.hiddenReason : '.'}
                  </p>
                ) : null}

                {c.message ? <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{c.message}</p> : null}

                {!c.hidden ? (
                  <div style={{ display: 'grid', gap: 4 }}>
                    <ReactionBar
                      targetType="altar_candle"
                      targetId={c.id}
                      href="/community/altar"
                      compact
                    />
                    <CommentThread
                      targetType="altar_candle"
                      targetId={c.id}
                      href="/community/altar"
                    />
                  </div>
                ) : null}

                <div style={{ marginTop: 'auto', paddingTop: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--muted)' }}>
                  <span>Burns until {new Date(c.expiresAt).toLocaleDateString('en-US', { timeZone: 'America/Detroit', month: 'short', day: 'numeric' })}</span>
                  {c.isMine ? (
                    <form action={extinguishCandleAction}>
                      <input type="hidden" name="id" value={c.id} />
                      <button type="submit" style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontSize: 12, textDecoration: 'underline', padding: 0 }}>
                        Extinguish
                      </button>
                    </form>
                  ) : (
                    <details>
                      <summary style={{ cursor: 'pointer', fontSize: 12 }}>Report</summary>
                      <form action={reportCandleAction} style={{ display: 'grid', gap: 6, marginTop: 6 }}>
                        <input type="hidden" name="id" value={c.id} />
                        <input name="reason" maxLength={300} placeholder="Why report?" style={{ ...input, padding: '4px 6px', fontSize: 12 }} />
                        <button type="submit" style={{ ...btn, padding: '4px 8px', fontSize: 12 }}>Send report</button>
                      </form>
                    </details>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </main>
  )
}
