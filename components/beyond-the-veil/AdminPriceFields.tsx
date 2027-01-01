'use client'
import { useState, type CSSProperties } from 'react'

export default function AdminPriceFields({
  title,
  priceCents,
  pricePending,
  inputStyle,
}: {
  title: string
  priceCents: number | null
  pricePending: boolean
  inputStyle: CSSProperties
}) {
  const [price, setPrice] = useState(priceCents !== null ? (priceCents / 100).toFixed(2) : '')
  const [display, setDisplay] = useState<'pending' | 'show'>(pricePending ? 'pending' : 'show')
  return (
    <>
      <label style={{ fontSize: 14 }}>
        Price ($):{' '}
        <input
          aria-label={'Price for ' + title}
          name="priceDollars"
          type="number"
          step="0.01"
          min="0"
          value={price}
          onChange={e => {
            const next = e.target.value
            setPrice(next)
            if (next.trim() !== '') setDisplay('show')
            else setDisplay('pending')
          }}
          placeholder="Confirm"
          style={{ ...inputStyle, width: 100 }}
        />
      </label>
      <label style={{ fontSize: 14 }}>
        What shoppers see:{' '}
        <select
          name="priceDisplay"
          aria-label={'Price display for ' + title}
          value={display}
          onChange={e => setDisplay(e.target.value === 'pending' ? 'pending' : 'show')}
          style={{ ...inputStyle, fontFamily: '"Newsreader", Georgia, serif' }}
        >
          <option value="show" disabled={price.trim() === ''}>Show the price</option>
          <option value="pending">Price pending</option>
        </select>
      </label>
    </>
  )
}
