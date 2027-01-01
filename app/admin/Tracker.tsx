'use client'

import { useState, useTransition } from 'react'
import { STAGES, STAGE_LABELS, COUPLE_ACCESS_STAGES, type Booking, type Stage, type PaymentKind, type PaymentMethod } from '@/lib/types/booking'
import { moveStageAction, recordPaymentAction } from './actions'

const card: React.CSSProperties = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 'var(--radius)', padding: 12, marginBottom: 10 }

export default function Tracker({ bookings }: { bookings: Booking[] }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const [payFor, setPayFor] = useState<string | null>(null)
  const [pay, setPay] = useState<{ kind: PaymentKind; amount: number; method: PaymentMethod }>({ kind: 'deposit', amount: 0, method: 'check' })

  function move(id: string, to: Stage) {
    start(async () => {
      const r = await moveStageAction(id, to)
      setMsg(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error })
    })
  }
  function record(id: string) {
    start(async () => {
      const r = await recordPaymentAction({ bookingId: id, ...pay })
      setMsg(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error })
      if (r.ok) setPayFor(null)
    })
  }

  return (
    <div>
      {msg && (
        <p role="status" style={{ padding: '8px 12px', borderRadius: 'var(--radius)', background: 'var(--raised)', border: '1px solid var(--line)', color: msg.ok ? 'var(--fg)' : 'var(--danger)' }}>
          {msg.text}
        </p>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        {STAGES.map(stage => {
          const items = bookings.filter(b => b.stage === stage)
          return (
            <section key={stage} style={{ background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 'var(--radius)', padding: 10 }}>
              <h3 style={{ color: 'var(--accent)', margin: '4px 0 10px', fontSize: 16 }}>{STAGE_LABELS[stage]} <span style={{ color: 'var(--muted)', fontWeight: 400 }}>({items.length})</span></h3>
              {items.map(b => {
                const hasDeposit = b.depositPaid > 0
                return (
                  <article key={b.id} style={card}>
                    <strong>{b.coupleNames}</strong>
                    <div style={{ fontSize: 13, marginTop: 4 }}>{b.eventDate || 'Date TBD'}{b.packageTier ? ' · ' + b.packageTier : ''}</div>
                    <div style={{ fontSize: 13 }}>Deposit: {hasDeposit ? '$' + b.depositPaid : '—'} · Balance: ${b.balanceDue}</div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 8, alignItems: 'center' }}>
                      <label style={{ fontSize: 12 }}>Move to</label>
                      <select disabled={pending} value={b.stage} onChange={e => move(b.id, e.target.value as Stage)} style={{ fontSize: 12, flex: 1 }}>
                        {STAGES.map(s => (
                          <option key={s} value={s} disabled={COUPLE_ACCESS_STAGES.includes(s) && !hasDeposit}>
                            {STAGE_LABELS[s]}{COUPLE_ACCESS_STAGES.includes(s) && !hasDeposit ? ' (needs deposit)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={{ display: 'flex', gap: 10, marginTop: 8, fontSize: 12 }}>
                      <button type="button" onClick={() => setPayFor(payFor === b.id ? null : b.id)} style={{ fontSize: 12, cursor: 'pointer' }}>Record payment</button>
                      <a href={'/admin/bookings/' + b.id} style={{ color: 'var(--accent)' }}>Details</a>
                    </div>
                    {payFor === b.id && (
                      <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <select value={pay.kind} onChange={e => setPay({ ...pay, kind: e.target.value as PaymentKind })}>
                          <option value="deposit">Deposit</option><option value="balance">Balance</option><option value="addon">Add-on</option><option value="refund">Refund</option>
                        </select>
                        <input type="number" min={0} step="0.01" placeholder="Amount" value={pay.amount || ''} onChange={e => setPay({ ...pay, amount: Number(e.target.value) })} />
                        <select value={pay.method} onChange={e => setPay({ ...pay, method: e.target.value as PaymentMethod })}>
                          {['cash', 'check', 'card', 'venmo', 'paypal', 'zelle', 'other'].map(m => <option key={m}>{m}</option>)}
                        </select>
                        <button type="button" disabled={pending} onClick={() => record(b.id)} style={{ background: 'var(--btn-bg)', color: 'var(--btn-fg)', border: 'none', padding: 6, borderRadius: 4, cursor: 'pointer' }}>Save payment</button>
                      </div>
                    )}
                  </article>
                )
              })}
            </section>
          )
        })}
      </div>
    </div>
  )
}
