'use client'
import { useState } from 'react'
import type { FundraiserRecord, FundraiserOrder, FulfillmentMethod } from '@/lib/data/fundraisers'

function money(cents: number): string {
  return '$' + (cents / 100).toFixed(2)
}

function fmtDate(d: string | null): string {
  if (!d) return ''
  const parts = d.split('-').map(Number)
  if (parts.length === 3 && parts.every(Number.isFinite)) {
    return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12)).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    })
  }
  return d
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: 8,
  border: '1px solid var(--line)',
  background: '#1e0c23',
  color: 'var(--fg)',
  fontSize: 15,
  fontFamily: 'inherit',
}

export default function FundraisersCommunityClient({
  fundraisers,
  initialOrders,
  paymentsConnected,
  defaultName,
  defaultEmail,
}: {
  fundraisers: FundraiserRecord[]
  initialOrders: (FundraiserOrder & { fundraiserName: string })[]
  paymentsConnected: boolean
  defaultName: string
  defaultEmail: string
}) {
  const [qtys, setQtys] = useState<Record<string, number>>({})
  const [activeId, setActiveId] = useState<string | null>(fundraisers[0]?.id ?? null)
  const [memberName, setMemberName] = useState(defaultName)
  const [memberEmail, setMemberEmail] = useState(defaultEmail)
  const [memberPhone, setMemberPhone] = useState('')
  const [fulfillment, setFulfillment] = useState<FulfillmentMethod>('pickup')
  const [shippingAddress, setShippingAddress] = useState('')
  const [notes, setNotes] = useState('')
  const [optIn, setOptIn] = useState(false)
  const [donorName, setDonorName] = useState(defaultName)
  const [submitting, setSubmitting] = useState(false)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const active = fundraisers.find(f => f.id === activeId) ?? fundraisers[0] ?? null

  function setQty(itemId: string, val: number) {
    setQtys(prev => ({ ...prev, [itemId]: Math.max(0, Math.min(99, val)) }))
  }

  async function submitOrder(e: React.FormEvent) {
    e.preventDefault()
    if (!active) return
    const chosen = active.items
      .map(it => ({ itemId: it.id, quantity: qtys[it.id] ?? 0 }))
      .filter(x => x.quantity > 0)
    if (chosen.length === 0) {
      setErrorMsg('Please choose at least one item before reserving.')
      return
    }
    setSubmitting(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      const chosenFulfillment: FulfillmentMethod =
        fulfillment === 'shipping' && active.shippingEnabled
          ? 'shipping'
          : active.pickupEnabled
            ? 'pickup'
            : 'shipping'

      const res = await fetch('/api/community/fundraisers/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fundraiserId: active.id,
          memberName,
          memberEmail,
          memberPhone,
          fulfillmentMethod: chosenFulfillment,
          shippingAddress,
          notes,
          donorRecognitionOptIn: optIn,
          donorDisplayName: optIn ? (donorName || memberName) : null,
          items: chosen,
        }),
      })
      const data = await res.json()
      if (!data.ok) {
        setErrorMsg(data.message || 'We couldn’t save your reservation. Please try again in a moment.')
      } else {
        setSuccessMsg(
          paymentsConnected
            ? 'We’ve saved your order, and we’re waiting for your payment. Thank you for supporting our community!'
            : 'We’ve saved your reservation, and you haven’t been charged anything. We’ll be in touch when it’s time to pay.',
        )
        setQtys({})
        setNotes('')
      }
    } catch {
      setErrorMsg('We couldn’t save your reservation. Please check your details and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const subtotalCents = active
    ? active.items.reduce((sum, it) => sum + it.priceCents * (qtys[it.id] ?? 0), 0)
    : 0
  const effectiveFulfillment: FulfillmentMethod = active
    ? fulfillment === 'shipping' && active.shippingEnabled
      ? 'shipping'
      : active.pickupEnabled
        ? 'pickup'
        : 'shipping'
    : 'pickup'
  const shippingCents = active && effectiveFulfillment === 'shipping' && subtotalCents > 0 ? active.shippingFlatCents : 0
  const totalCents = subtotalCents + shippingCents

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {!paymentsConnected && (
        <div className="card" style={{ borderColor: '#d4a496', padding: 14 }}>
          <strong style={{ color: '#d4a496' }}>You won’t need to pay online today.</strong>{' '}
          <span style={{ color: 'var(--muted)', fontSize: 15 }}>
            You can reserve your items now, and we’ll let you know when you’re able to pay online.
          </span>
        </div>
      )}

      {fundraisers.length === 0 ? (
        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ marginTop: 0, color: '#d4a496' }}>No Active Fundraisers Right Now</h2>
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: 16 }}>
            Check back soon — upcoming community and Guild fundraisers will appear here as soon as they open.
          </p>
        </div>
      ) : (
        <>
          {fundraisers.length > 1 && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {fundraisers.map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveId(f.id)}
                  style={{
                    padding: '10px 16px',
                    borderRadius: 10,
                    border: f.id === active?.id ? '2px solid #d4a496' : '1px solid var(--line)',
                    background: f.id === active?.id ? '#8f5b52' : 'transparent',
                    color: '#fcf4f3',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontSize: 15,
                  }}
                >
                  {f.name}
                </button>
              ))}
            </div>
          )}

          {active && (
            <section className="card" style={{ padding: 22 }}>
              {active.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={active.imageUrl}
                  alt={active.name}
                  style={{ width: '100%', maxHeight: 320, objectFit: 'cover', borderRadius: 12, marginBottom: 16 }}
                />
              )}
              <h2 style={{ margin: '0 0 6px', color: '#d4a496' }}>{active.name}</h2>
              <p style={{ margin: '0 0 10px', fontSize: 14, color: 'var(--muted)' }}>
                Supporting: <strong style={{ color: 'var(--fg)' }}>{active.beneficiary}</strong>
                {active.cutoffDate ? ` · Order cutoff: ${fmtDate(active.cutoffDate)}` : ''}
                {active.eventDate ? ` · Pickup / Event: ${fmtDate(active.eventDate)}` : ''}
              </p>
              {active.description && (
                <p style={{ margin: '0 0 18px', fontSize: 16, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{active.description}</p>
              )}

              {successMsg && (
                <p style={{ color: '#d4a496', background: 'rgba(212,164,150,0.14)', padding: '12px 14px', borderRadius: 10 }}>{successMsg}</p>
              )}
              {errorMsg && (
                <p role="alert" style={{ color: '#f3a6a6', background: 'rgba(243,166,166,0.14)', padding: '12px 14px', borderRadius: 10 }}>{errorMsg}</p>
              )}

              <form onSubmit={submitOrder} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <h3 style={{ margin: '4px 0 0', color: '#d4a496' }}>Choose Your Items</h3>
                {active.items.length === 0 ? (
                  <p style={{ color: 'var(--muted)', margin: 0 }}>We’re still gathering items for this fundraiser. Please check back soon.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {active.items.map(it => {
                      const q = qtys[it.id] ?? 0
                      return (
                        <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 12, borderRadius: 10, border: '1px solid var(--line)' }}>
                          <div>
                            <strong style={{ fontSize: 16 }}>{it.name}</strong> — <span style={{ color: '#d4a496' }}>{money(it.priceCents)}</span>
                            {it.description && <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--muted)' }}>{it.description}</p>}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <button type="button" onClick={() => setQty(it.id, q - 1)} style={{ width: 34, height: 34, borderRadius: 8, border: '1px solid var(--line)', background: 'transparent', color: 'var(--fg)', fontSize: 18, cursor: 'pointer' }}>−</button>
                            <span style={{ minWidth: 24, textAlign: 'center', fontSize: 16, fontWeight: 600 }}>{q}</span>
                            <button type="button" onClick={() => setQty(it.id, q + 1)} style={{ width: 34, height: 34, borderRadius: 8, border: '1px solid #d4a496', background: '#8f5b52', color: '#fcf4f3', fontSize: 18, cursor: 'pointer' }}>+</button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                <div style={{ borderTop: '1px solid var(--line)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <h3 style={{ margin: 0, color: '#d4a496' }}>Pickup or Shipping</h3>
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                    {active.pickupEnabled && (
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15 }}>
                        <input type="radio" name="fulfillment" checked={effectiveFulfillment === 'pickup'} onChange={() => setFulfillment('pickup')} />
                        <span>Free Pickup at the Church</span>
                      </label>
                    )}
                    {active.shippingEnabled && (
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15 }}>
                        <input type="radio" name="fulfillment" checked={effectiveFulfillment === 'shipping'} onChange={() => setFulfillment('shipping')} />
                        <span>Flat-Rate Shipping ({money(active.shippingFlatCents)})</span>
                      </label>
                    )}
                  </div>
                  {effectiveFulfillment === 'pickup' && active.pickupDetails && (
                    <p style={{ margin: 0, fontSize: 14, color: 'var(--muted)' }}>{active.pickupDetails}</p>
                  )}
                  {effectiveFulfillment === 'shipping' && (
                    <label>
                      <div style={{ marginBottom: 4, fontWeight: 600 }}>Shipping Address *</div>
                      <textarea required rows={2} value={shippingAddress} onChange={e => setShippingAddress(e.target.value)} placeholder="Street address, city, state, ZIP" style={inputStyle} />
                    </label>
                  )}
                </div>

                <div style={{ borderTop: '1px solid var(--line)', paddingTop: 14, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <label>
                    <div style={{ marginBottom: 4, fontWeight: 600 }}>Your Name *</div>
                    <input required value={memberName} onChange={e => setMemberName(e.target.value)} style={inputStyle} />
                  </label>
                  <label>
                    <div style={{ marginBottom: 4, fontWeight: 600 }}>Email *</div>
                    <input required type="email" value={memberEmail} onChange={e => setMemberEmail(e.target.value)} style={inputStyle} />
                  </label>
                  <label>
                    <div style={{ marginBottom: 4, fontWeight: 600 }}>Phone (optional)</div>
                    <input value={memberPhone} onChange={e => setMemberPhone(e.target.value)} style={inputStyle} />
                  </label>
                  <label>
                    <div style={{ marginBottom: 4, fontWeight: 600 }}>Order Notes (optional)</div>
                    <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any helpful note for the team" style={inputStyle} />
                  </label>
                </div>

                <div style={{ borderTop: '1px solid var(--line)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15 }}>
                    <input type="checkbox" checked={optIn} onChange={e => setOptIn(e.target.checked)} />
                    <span>Include my name on the public Donor Recognition list (optional)</span>
                  </label>
                  {optIn && (
                    <label>
                      <div style={{ marginBottom: 4, fontSize: 14 }}>Name to show on the Donor Recognition list</div>
                      <input value={donorName} onChange={e => setDonorName(e.target.value)} placeholder="e.g. The Dupp Family" style={{ ...inputStyle, maxWidth: 340 }} />
                    </label>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, borderTop: '1px solid var(--line)', paddingTop: 14 }}>
                  <div style={{ fontSize: 18 }}>
                    Total: <strong style={{ color: '#d4a496' }}>{money(totalCents)}</strong>
                    {shippingCents > 0 && <span style={{ fontSize: 14, color: 'var(--muted)' }}> (includes {money(shippingCents)} shipping)</span>}
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || subtotalCents === 0}
                    style={{
                      padding: '13px 26px',
                      borderRadius: 10,
                      border: 'none',
                      background: '#8f5b52',
                      color: '#fcf4f3',
                      fontSize: 16,
                      fontWeight: 600,
                      cursor: submitting || subtotalCents === 0 ? 'not-allowed' : 'pointer',
                      opacity: submitting || subtotalCents === 0 ? 0.6 : 1,
                      fontFamily: 'inherit',
                    }}
                  >
                    {submitting ? 'Saving…' : paymentsConnected ? 'Place Order' : 'Reserve Order (No Payment Yet)'}
                  </button>
                </div>
              </form>

              {active.donors && active.donors.length > 0 && (
                <div style={{ borderTop: '1px solid var(--line)', marginTop: 22, paddingTop: 16 }}>
                  <h3 style={{ margin: '0 0 8px', color: '#d4a496' }}>Community Supporters</h3>
                  <p style={{ margin: '0 0 10px', fontSize: 14, color: 'var(--muted)' }}>
                    Thank you to the supporters who chose to be recognized:
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {active.donors.map((d, idx) => (
                      <span key={idx} style={{ padding: '4px 12px', borderRadius: 999, border: '1px solid #d4a496', fontSize: 14 }}>
                        {d.donorDisplayName}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </>
      )}

      {initialOrders.length > 0 && (
        <section className="card" style={{ padding: 20 }}>
          <h2 style={{ marginTop: 0, color: '#d4a496' }}>My Reservations &amp; Orders</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {initialOrders.map(o => (
              <div key={o.id} style={{ padding: 12, borderRadius: 10, border: '1px solid var(--line)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <strong>{o.fundraiserName}</strong>
                  <span style={{ fontSize: 13, padding: '2px 10px', borderRadius: 999, background: 'rgba(143,91,82,0.3)', color: '#fcf4f3' }}>
                    {o.status.replace('_', ' ')}
                  </span>
                </div>
                <div style={{ fontSize: 14, color: 'var(--muted)', marginTop: 4 }}>
                  {o.items.map(l => `${l.quantity}× ${l.itemName}`).join(', ')} — {money(o.totalCents)} ({o.fulfillmentMethod})
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
