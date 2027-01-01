'use client'
import { BTV_BARTER_ENABLED } from '@/lib/beyond-the-veil/types'

import { useEffect, useState } from 'react'
import { createBtvOrderAction, type OrderFormState } from '@/app/beyond-the-veil/actions'
import type { BtvProductVariant } from '@/lib/beyond-the-veil/types'

function ReservationForm({
  productId,
  productTitle,
  variants,
  acceptsBarterTrade,
  pickupMainSt,
  pickupMarket,
  defaultName,
  defaultEmail,
}: {
  productId: string
  productTitle: string
  variants: BtvProductVariant[]
  acceptsBarterTrade: boolean
  pickupMainSt: boolean
  pickupMarket: boolean
  defaultName?: string | null
  defaultEmail?: string | null
}) {
  const [kind, setKind] = useState<'reserve' | 'inquire' | 'trade_offer'>('reserve')
  const [busy, setBusy] = useState(false)
  const [state, setState] = useState<OrderFormState>({ status: 'idle' })

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      const formData = new FormData(e.currentTarget)
      const res = await createBtvOrderAction(state, formData)
      setState(res)
    } catch {
      setState({ status: 'error', message: 'We could not send your request right now. Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  if (state.status === 'ok') {
    return (
      <div className="btv-panel" role="status">
        <h3>Request received</h3>
        <p style={{ margin: 0 }}>
          Thank you! Your {state.kind === 'trade_offer' ? 'trade offer' : state.kind === 'inquire' ? 'question' : 'reservation'} for{' '}
          <strong>{productTitle}</strong> has been logged under reference <strong>{state.orderNumber}</strong>.
        </p>
        <p className="btv-muted">
          No payment has been charged online. The maker or shop team will follow up by email to confirm pickup details.
        </p>
      </div>
    )
  }

  const buttonLabel =
    kind === 'trade_offer'
      ? 'Send trade offer'
      : kind === 'inquire'
        ? 'Send question'
        : 'Reserve this item'

  return (
    <form onSubmit={handleSubmit} className="btv-panel">
      <h3>{BTV_BARTER_ENABLED ? 'Reserve, ask a question, or offer a trade' : 'Reserve or ask a question'}</h3>
      <p className="btv-muted">
        No card or online payment is needed right now. Tell us how you would like to proceed and we will hold the item or reply by email.
      </p>

      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="orderKind" value={kind} />

      <div className="btv-filters" role="group" aria-label="Request type">
        <button
          type="button"
          className="btv-filter-pill"
          aria-current={kind === 'reserve' ? 'page' : undefined}
          onClick={() => setKind('reserve')}
        >
          Reserve item
        </button>
        <button
          type="button"
          className="btv-filter-pill"
          aria-current={kind === 'inquire' ? 'page' : undefined}
          onClick={() => setKind('inquire')}
        >
          Ask a question
        </button>
        {BTV_BARTER_ENABLED && acceptsBarterTrade && (
          <button
            type="button"
            className="btv-filter-pill"
            aria-current={kind === 'trade_offer' ? 'page' : undefined}
            onClick={() => setKind('trade_offer')}
          >
            Offer a trade
          </button>
        )}
      </div>

      {variants.length > 0 && (
        <div className="btv-field">
          <label htmlFor="btv-variant">{variants[0].name}</label>
          <select id="btv-variant" name="selectedVariant" defaultValue={variants[0].options[0]}>
            {variants[0].options.map(opt => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        </div>
      )}

      {kind !== 'inquire' && (
        <div className="btv-field">
          <label htmlFor="btv-qty">Quantity</label>
          <input id="btv-qty" name="quantity" type="number" min={1} max={20} defaultValue={1} />
        </div>
      )}

      <div className="btv-field">
        <label htmlFor="btv-pickup">Pickup preference</label>
        <select id="btv-pickup" name="pickupMethod" defaultValue={pickupMainSt ? 'main_st' : pickupMarket ? 'market' : 'discuss'}>
          {pickupMainSt && <option value="main_st">Pick up at Beyond the Veil (101 Main St, Horton during shop hours)</option>}
          {pickupMarket && <option value="market">Pick up at an upcoming craft market</option>}
          <option value="discuss">Discuss pickup or delivery by email</option>
        </select>
      </div>

      {kind === 'reserve' && (
        <div className="btv-field">
          <label htmlFor="btv-pay">How would you prefer to settle in person?</label>
          <select id="btv-pay" name="paymentPreference" defaultValue="cash_in_store">
            <option value="cash_in_store">Cash in person at pickup</option>
            {BTV_BARTER_ENABLED && acceptsBarterTrade && <option value="barter_trade">Barter or trade</option>}
            <option value="discuss">Let’s discuss when we confirm</option>
          </select>
        </div>
      )}

      {BTV_BARTER_ENABLED && kind === 'trade_offer' && (
        <div className="btv-field">
          <label htmlFor="btv-trade">What would you like to offer in trade?</label>
          <textarea
            id="btv-trade"
            name="tradeOfferDetails"
            required
            placeholder="Describe the handmade goods, herbs, art, or skills you would like to trade."
          />
        </div>
      )}

      <div className="btv-field">
        <label htmlFor="btv-name">Your name</label>
        <input id="btv-name" name="buyerName" required defaultValue={defaultName ?? ''} placeholder="Your name" />
      </div>

      <div className="btv-field">
        <label htmlFor="btv-email">Your email</label>
        <input id="btv-email" name="buyerEmail" type="email" required defaultValue={defaultEmail ?? ''} placeholder="you@example.com" />
      </div>

      <div className="btv-field">
        <label htmlFor="btv-phone">Phone number (optional)</label>
        <input id="btv-phone" name="buyerPhone" type="tel" placeholder="Optional phone for pickup updates" />
      </div>

      <div className="btv-field">
        <label htmlFor="btv-note">Note for the maker or shop (optional)</label>
        <textarea
          id="btv-note"
          name="buyerNote"
          placeholder={kind === 'inquire' ? 'Ask about custom sizes, ingredients, scent notes, or upcoming batches.' : 'Add any timing notes, gift wrap requests, or questions.'}
        />
      </div>

      {state.status === 'error' && (
        <p role="alert" style={{ color: '#f0a3a3', margin: 0 }}>{state.message}</p>
      )}

      <button type="submit" className="btv-btn" disabled={busy} style={{ width: '100%' }}>
        {busy ? 'Sending your request…' : buttonLabel}
      </button>
    </form>
  )
}


export default function ProductOrderForm(props: React.ComponentProps<typeof ReservationForm> & { pricePending?: boolean }) {
  const { pricePending, ...rest } = props
  if (pricePending) return <AskAboutPiece {...rest} />
  return <ReservationForm {...rest} />
}

function AskAboutPiece({
  productId,
  productTitle,
  variants,
  defaultName,
  defaultEmail,
}: React.ComponentProps<typeof ReservationForm>) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [state, setState] = useState<OrderFormState>({ status: 'idle' })

  useEffect(() => {
    const show = () => {
      if (window.location.hash === '#ask-about-piece') setOpen(true)
    }
    show()
    window.addEventListener('hashchange', show)
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.('a[href="#ask-about-piece"]')
      if (a) setOpen(true)
    }
    document.addEventListener('click', onClick)
    return () => {
      window.removeEventListener('hashchange', show)
      document.removeEventListener('click', onClick)
    }
  }, [])

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      setState(await createBtvOrderAction(state, new FormData(e.currentTarget)))
    } catch {
      setState({ status: 'error', message: 'We could not send your question right now. Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  if (state.status === 'ok') {
    return (
      <div id="ask-about-piece" className="btv-panel" role="status">
        <h3>We received your question</h3>
        <p style={{ margin: 0 }}>
          Thank you! The shop team has your question about <strong>{productTitle}</strong>, under reference <strong>{state.orderNumber}</strong>.
        </p>
        <p className="btv-muted">We will confirm the price with you by email first. No payment has been taken.</p>
      </div>
    )
  }

  return (
    <div id="ask-about-piece" className="btv-panel" style={{ scrollMarginTop: 20 }}>
      <h3 style={{ marginTop: 0 }}>Ask about this piece</h3>
      <p className="btv-muted">
        We will confirm the price with you before anything else. No payment is needed, and you don&apos;t need to sign in.
      </p>
      {!open ? (
        <button type="button" className="btv-btn" style={{ width: '100%' }} aria-expanded={false} onClick={() => setOpen(true)}>
          Ask about this piece
        </button>
      ) : (
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <input type="hidden" name="productId" value={productId} />
          <input type="hidden" name="orderKind" value="inquire" />
          <input type="hidden" name="pickupMethod" value="discuss" />
          <input type="hidden" name="paymentPreference" value="discuss" />
          {variants.length > 0 && (
            <div className="btv-field">
              <label htmlFor="btv-ask-variant">{variants[0].name}</label>
              <select id="btv-ask-variant" name="selectedVariant" defaultValue={variants[0].options[0]}>
                {variants[0].options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
              </select>
            </div>
          )}
          <div className="btv-field">
            <label htmlFor="btv-ask-name">Your name</label>
            <input id="btv-ask-name" name="buyerName" required minLength={2} autoComplete="name" defaultValue={defaultName ?? ''} />
          </div>
          <div className="btv-field">
            <label htmlFor="btv-ask-email">Your email</label>
            <input id="btv-ask-email" name="buyerEmail" type="email" required autoComplete="email" defaultValue={defaultEmail ?? ''} />
          </div>
          <div className="btv-field">
            <label htmlFor="btv-ask-note">Your question (optional)</label>
            <textarea id="btv-ask-note" name="buyerNote" placeholder="Tell us anything you would like to know about this piece." />
          </div>
          {state.status === 'error' && <p role="alert" style={{ color: '#f0a3a3', margin: 0 }}>{state.message}</p>}
          <button type="submit" className="btv-btn" disabled={busy} style={{ width: '100%' }}>
            {busy ? 'Sending your question…' : 'Send my question'}
          </button>
        </form>
      )}
    </div>
  )
}
