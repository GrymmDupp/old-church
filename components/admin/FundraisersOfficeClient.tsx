'use client'
import { useState } from 'react'
import type {
  FundraiserRecord,
  GuildCharity,
  FutureFundraiserIdea,
  OrderStatus,
  FundraiserStatus,
} from '@/lib/data/fundraisers'

const STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'reserved', label: 'Reserved (Payment Pending)' },
  { value: 'pending_payment', label: 'Pending Payment' },
  { value: 'paid', label: 'Paid' },
  { value: 'ready', label: 'Ready' },
  { value: 'picked_up', label: 'Picked Up' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'canceled', label: 'Canceled' },
]

function money(cents: number): string {
  return '$' + (cents / 100).toFixed(2)
}

function fmtDate(d: string | null): string {
  if (!d) return '—'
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

const primaryBtn: React.CSSProperties = {
  padding: '11px 20px',
  borderRadius: 10,
  border: 'none',
  background: '#8f5b52',
  color: '#fcf4f3',
  fontSize: 15,
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'inherit',
}

const secondaryBtn: React.CSSProperties = {
  padding: '9px 16px',
  borderRadius: 8,
  border: '1px solid #d4a496',
  background: 'transparent',
  color: 'var(--fg)',
  fontSize: 14,
  cursor: 'pointer',
  fontFamily: 'inherit',
}

export default function FundraisersOfficeClient({
  initialFundraisers,
  initialGuildCharities,
  initialFutureIdeas,
  paymentsConnected,
}: {
  initialFundraisers: FundraiserRecord[]
  initialGuildCharities: GuildCharity[]
  initialFutureIdeas: FutureFundraiserIdea[]
  paymentsConnected: boolean
}) {
  const [fundraisers, setFundraisers] = useState<FundraiserRecord[]>(initialFundraisers)
  const [charities, setCharities] = useState<GuildCharity[]>(initialGuildCharities)
  const [ideas, setIdeas] = useState<FutureFundraiserIdea[]>(initialFutureIdeas)
  const [topTab, setTopTab] = useState<'campaigns' | 'charities' | 'ideas'>('campaigns')
  const [selectedId, setSelectedId] = useState<string | null>(initialFundraisers[0]?.id ?? null)
  const [subTab, setSubTab] = useState<'details' | 'items' | 'orders'>('details')
  const [creatingNew, setCreatingNew] = useState(initialFundraisers.length === 0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // New Fundraiser form state
  const [newName, setNewName] = useState('')
  const [newProgramId, setNewProgramId] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [newBeneficiary, setNewBeneficiary] = useState('The Old Church With The Purple Door')
  const [newGuildCharityId, setNewGuildCharityId] = useState('')
  const [newGoalDollars, setNewGoalDollars] = useState('')
  const [newStartDate, setNewStartDate] = useState('')
  const [newCutoffDate, setNewCutoffDate] = useState('')
  const [newEventDate, setNewEventDate] = useState('')
  const [newPickupEnabled, setNewPickupEnabled] = useState(true)
  const [newPickupDetails, setNewPickupDetails] = useState('Free pickup at The Old Church with the Purple Door, 101 Main St, Horton, MI.')
  const [newShippingEnabled, setNewShippingEnabled] = useState(false)
  const [newShippingDollars, setNewShippingDollars] = useState('0')
  const [newImageFile, setNewImageFile] = useState<File | null>(null)

  // Add Item form state
  const [itemName, setItemName] = useState('')
  const [itemDesc, setItemDesc] = useState('')
  const [itemPrice, setItemPrice] = useState('')
  const [itemLimit, setItemLimit] = useState('')
  const [itemSort, setItemSort] = useState('0')

  // Guild Charity form state
  const [gcGuild, setGcGuild] = useState('')
  const [gcCharity, setGcCharity] = useState('')
  const [gcNotes, setGcNotes] = useState('')

  // Future Idea form state
  const [ideaTitle, setIdeaTitle] = useState('')
  const [ideaGuild, setIdeaGuild] = useState('')
  const [ideaCharity, setIdeaCharity] = useState('')
  const [ideaFormat, setIdeaFormat] = useState('')
  const [ideaPotential, setIdeaPotential] = useState('')
  const [ideaSeason, setIdeaSeason] = useState('')
  const [ideaNotes, setIdeaNotes] = useState('')

  const selected = fundraisers.find(f => f.id === selectedId) ?? null

  async function reload(selectAfter?: string) {
    const res = await fetch('/api/admin/fundraisers', { cache: 'no-store' })
    const data = await res.json()
    if (data.ok) {
      setFundraisers(data.fundraisers)
      setCharities(data.guildCharities)
      setIdeas(data.futureIdeas)
      if (selectAfter) {
        setSelectedId(selectAfter)
        setCreatingNew(false)
      }
    }
  }

  async function handleCreateFundraiser(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const fd = new FormData()
      fd.append('name', newName)
      fd.append('programId', newProgramId)
      fd.append('description', newDescription)
      fd.append('beneficiary', newBeneficiary)
      fd.append('guildCharityId', newGuildCharityId)
      fd.append('goalDollars', newGoalDollars)
      fd.append('startDate', newStartDate)
      fd.append('cutoffDate', newCutoffDate)
      fd.append('eventDate', newEventDate)
      fd.append('pickupEnabled', String(newPickupEnabled))
      fd.append('pickupDetails', newPickupDetails)
      fd.append('shippingEnabled', String(newShippingEnabled))
      fd.append('shippingFlatDollars', newShippingDollars || '0')
      fd.append('status', 'draft')
      if (newImageFile) fd.append('image', newImageFile)

      const res = await fetch('/api/admin/fundraisers', { method: 'POST', body: fd })
      const data = await res.json()
      if (!data.ok) {
        setError(data.message || 'Could not create fundraiser.')
      } else {
        setNewName('')
        setNewProgramId('')
        setNewDescription('')
        setNewGoalDollars('')
        setNewImageFile(null)
        setNotice('Fundraiser saved as a draft. Next, add your items and publish when ready.')
        await reload(data.id)
        setSubTab('items')
      }
    } catch {
      setError('Could not create fundraiser.')
    } finally {
      setBusy(false)
    }
  }

  async function handleQuickStatus(id: string, status: FundraiserStatus) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const res = await fetch('/api/admin/fundraisers/' + encodeURIComponent(id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const data = await res.json()
      if (!data.ok) setError(data.message || 'Could not update status.')
      else {
        setNotice(status === 'live' ? 'Fundraiser is now LIVE for community members.' : status === 'closed' ? 'Fundraiser is now closed.' : 'Fundraiser moved back to draft.')
        await reload(id)
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleSaveDetails(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!selected) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const form = new FormData(e.currentTarget)
      form.set('pickupEnabled', String(form.get('pickupEnabled') === 'on'))
      form.set('shippingEnabled', String(form.get('shippingEnabled') === 'on'))
      const res = await fetch('/api/admin/fundraisers/' + encodeURIComponent(selected.id), {
        method: 'PATCH',
        body: form,
      })
      const data = await res.json()
      if (!data.ok) setError(data.message || 'Could not save changes.')
      else {
        setNotice('Fundraiser details saved.')
        await reload(selected.id)
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault()
    if (!selected) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const res = await fetch('/api/admin/fundraisers/' + encodeURIComponent(selected.id) + '/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: itemName,
          description: itemDesc,
          priceDollars: Number(itemPrice || 0),
          quantityLimit: itemLimit === '' ? null : Number(itemLimit),
          sortOrder: Number(itemSort || 0),
        }),
      })
      const data = await res.json()
      if (!data.ok) setError(data.message || 'Could not add item.')
      else {
        setItemName('')
        setItemDesc('')
        setItemPrice('')
        setItemLimit('')
        setItemSort(String((selected.items.length + 1) * 10))
        setNotice('Item added.')
        await reload(selected.id)
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleDeleteItem(itemId: string) {
    if (!selected) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(
        '/api/admin/fundraisers/' + encodeURIComponent(selected.id) + '/items?itemId=' + encodeURIComponent(itemId),
        { method: 'DELETE' },
      )
      const data = await res.json()
      if (!data.ok) setError(data.message || 'Could not delete item.')
      else await reload(selected.id)
    } finally {
      setBusy(false)
    }
  }

  async function handleOrderStatus(orderId: string, status: OrderStatus) {
    if (!selected) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/fundraisers/' + encodeURIComponent(selected.id) + '/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status }),
      })
      const data = await res.json()
      if (!data.ok) setError(data.message || 'Could not update order.')
      else await reload(selected.id)
    } finally {
      setBusy(false)
    }
  }

  async function handleAddCharity(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/fundraisers/bank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'charity', guildName: gcGuild, charityName: gcCharity, notes: gcNotes }),
      })
      const data = await res.json()
      if (!data.ok) setError(data.message || 'Could not save Guild charity.')
      else {
        setGcGuild('')
        setGcCharity('')
        setGcNotes('')
        setNotice('Guild charity added.')
        await reload()
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleAddIdea(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/fundraisers/bank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'idea',
          title: ideaTitle,
          guildName: ideaGuild,
          charityName: ideaCharity,
          format: ideaFormat,
          estPotential: ideaPotential,
          seasonPriority: ideaSeason,
          notes: ideaNotes,
        }),
      })
      const data = await res.json()
      if (!data.ok) setError(data.message || 'Could not save idea.')
      else {
        setIdeaTitle('')
        setIdeaGuild('')
        setIdeaCharity('')
        setIdeaFormat('')
        setIdeaPotential('')
        setIdeaSeason('')
        setIdeaNotes('')
        setNotice('Idea added to the Future Fundraisers bank.')
        await reload()
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleDeleteBank(kind: 'charity' | 'idea', id: string) {
    setBusy(true)
    try {
      await fetch('/api/admin/fundraisers/bank?kind=' + kind + '&id=' + encodeURIComponent(id), { method: 'DELETE' })
      await reload()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      {!paymentsConnected && (
        <div className="card" style={{ borderColor: '#d4a496', marginBottom: 16, padding: 14 }}>
          <strong style={{ color: '#d4a496' }}>Online payments not connected yet.</strong>{' '}
          <span style={{ color: 'var(--muted)', fontSize: 15 }}>
            Members can reserve items on any Live fundraiser and their orders appear here as &ldquo;Reserved (Payment Pending)&rdquo;. No card charges happen until online payments are connected.
          </span>
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 20 }}>
        <button type="button" onClick={() => setTopTab('campaigns')} style={topTab === 'campaigns' ? primaryBtn : secondaryBtn}>
          Fundraisers ({fundraisers.length})
        </button>
        <button type="button" onClick={() => setTopTab('charities')} style={topTab === 'charities' ? primaryBtn : secondaryBtn}>
          Guild Charities ({charities.length})
        </button>
        <button type="button" onClick={() => setTopTab('ideas')} style={topTab === 'ideas' ? primaryBtn : secondaryBtn}>
          Future Ideas Bank ({ideas.length})
        </button>
        <a href="/community/fundraisers" style={{ ...secondaryBtn, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>
          View Member Page →
        </a>
      </div>

      {notice && <p style={{ color: '#d4a496', background: 'rgba(212,164,150,0.12)', padding: '10px 14px', borderRadius: 8 }}>{notice}</p>}
      {error && <p role="alert" style={{ color: '#f3a6a6', background: 'rgba(243,166,166,0.12)', padding: '10px 14px', borderRadius: 8 }}>{error}</p>}

      {topTab === 'campaigns' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 290px) 1fr', gap: 20, alignItems: 'start' }}>
          <aside className="card" style={{ padding: 14 }}>
            <button
              type="button"
              onClick={() => { setCreatingNew(true); setSelectedId(null); setError(null); setNotice(null) }}
              style={{ ...primaryBtn, width: '100%', marginBottom: 14 }}
            >
              + New Fundraiser
            </button>

            {fundraisers.length === 0 ? (
              <p style={{ color: 'var(--muted)', fontSize: 14, margin: 0 }}>
                No fundraisers yet. Use the form to create your first campaign.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {fundraisers.map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => { setSelectedId(f.id); setCreatingNew(false); setError(null); setNotice(null) }}
                    style={{
                      textAlign: 'left',
                      padding: '12px 14px',
                      borderRadius: 10,
                      border: !creatingNew && selectedId === f.id ? '2px solid #d4a496' : '1px solid var(--line)',
                      background: !creatingNew && selectedId === f.id ? 'rgba(143,91,82,0.22)' : 'transparent',
                      color: 'var(--fg)',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: 15 }}>{f.name}</strong>
                      <span style={{
                        fontSize: 12,
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: f.status === 'live' ? '#8f5b52' : 'rgba(212,164,150,0.18)',
                        color: '#fcf4f3',
                        textTransform: 'capitalize',
                      }}>
                        {f.status}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                      {f.items.length} item{f.items.length === 1 ? '' : 's'} · {f.orders.length} order{f.orders.length === 1 ? '' : 's'}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </aside>

          <section className="card" style={{ padding: 20 }}>
            {creatingNew ? (
              <form onSubmit={handleCreateFundraiser} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <h2 style={{ margin: 0, color: '#d4a496' }}>Create a New Fundraiser</h2>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: 15 }}>
                  Start as a draft. You can add items and publish it whenever you&apos;re ready.
                </p>

                <label>
                  <div style={{ marginBottom: 4, fontWeight: 600 }}>Fundraiser Name *</div>
                  <input required value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g. Open the Threshold — Pasta Fundraiser" style={inputStyle} />
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <label>
                    <div style={{ marginBottom: 4, fontWeight: 600 }}>Program Code (optional)</div>
                    <input value={newProgramId} onChange={e => setNewProgramId(e.target.value)} placeholder="e.g. PASTA-FUNDRAISER-2027" style={inputStyle} />
                  </label>
                  <label>
                    <div style={{ marginBottom: 4, fontWeight: 600 }}>Goal in Dollars (optional)</div>
                    <input type="number" step="0.01" min="0" value={newGoalDollars} onChange={e => setNewGoalDollars(e.target.value)} placeholder="e.g. 8000" style={inputStyle} />
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <label>
                    <div style={{ marginBottom: 4, fontWeight: 600 }}>Beneficiary / Cause</div>
                    <input value={newBeneficiary} onChange={e => setNewBeneficiary(e.target.value)} style={inputStyle} />
                  </label>
                  <label>
                    <div style={{ marginBottom: 4, fontWeight: 600 }}>Linked Guild Charity (optional)</div>
                    <select value={newGuildCharityId} onChange={e => setNewGuildCharityId(e.target.value)} style={inputStyle}>
                      <option value="">Church-wide / None</option>
                      {charities.map(c => (
                        <option key={c.id} value={c.id}>{c.guildName} — {c.charityName}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <label>
                  <div style={{ marginBottom: 4, fontWeight: 600 }}>Description</div>
                  <textarea rows={3} value={newDescription} onChange={e => setNewDescription(e.target.value)} placeholder="What is this fundraiser for, and how does it work?" style={inputStyle} />
                </label>

                <label>
                  <div style={{ marginBottom: 4, fontWeight: 600 }}>Cover Image (optional)</div>
                  <input type="file" accept="image/*" onChange={e => setNewImageFile(e.target.files?.[0] ?? null)} style={{ fontSize: 14, fontFamily: 'inherit' }} />
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                  <label>
                    <div style={{ marginBottom: 4, fontWeight: 600 }}>Start Date</div>
                    <input type="date" value={newStartDate} onChange={e => setNewStartDate(e.target.value)} style={inputStyle} />
                  </label>
                  <label>
                    <div style={{ marginBottom: 4, fontWeight: 600 }}>Order Cutoff Date</div>
                    <input type="date" value={newCutoffDate} onChange={e => setNewCutoffDate(e.target.value)} style={inputStyle} />
                  </label>
                  <label>
                    <div style={{ marginBottom: 4, fontWeight: 600 }}>Pickup / Event Date</div>
                    <input type="date" value={newEventDate} onChange={e => setNewEventDate(e.target.value)} style={inputStyle} />
                  </label>
                </div>

                <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <strong style={{ color: '#d4a496' }}>Fulfillment Options</strong>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input type="checkbox" checked={newPickupEnabled} onChange={e => setNewPickupEnabled(e.target.checked)} />
                    <span>Allow free pickup at the church</span>
                  </label>
                  {newPickupEnabled && (
                    <textarea rows={2} value={newPickupDetails} onChange={e => setNewPickupDetails(e.target.value)} placeholder="Pickup location, hours, or instructions" style={inputStyle} />
                  )}
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input type="checkbox" checked={newShippingEnabled} onChange={e => setNewShippingEnabled(e.target.checked)} />
                    <span>Allow flat-rate shipping</span>
                  </label>
                  {newShippingEnabled && (
                    <label>
                      <div style={{ marginBottom: 4, fontSize: 14 }}>Flat shipping rate (dollars)</div>
                      <input type="number" step="0.01" min="0" value={newShippingDollars} onChange={e => setNewShippingDollars(e.target.value)} style={{ ...inputStyle, maxWidth: 180 }} />
                    </label>
                  )}
                </div>

                <div>
                  <button type="submit" disabled={busy} style={primaryBtn}>
                    {busy ? 'Saving…' : 'Save Draft Fundraiser'}
                  </button>
                </div>
              </form>
            ) : selected ? (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, borderBottom: '1px solid var(--line)', paddingBottom: 14, marginBottom: 16 }}>
                  <div>
                    <h2 style={{ margin: 0, color: '#d4a496' }}>{selected.name}</h2>
                    <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--muted)' }}>
                      Status: <strong style={{ color: 'var(--fg)', textTransform: 'capitalize' }}>{selected.status}</strong>
                      {selected.programId ? ` · Code: ${selected.programId}` : ''}
                      {selected.cutoffDate ? ` · Cutoff: ${fmtDate(selected.cutoffDate)}` : ''}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {selected.status !== 'live' && (
                      <button type="button" disabled={busy} onClick={() => handleQuickStatus(selected.id, 'live')} style={primaryBtn}>
                        Publish Live
                      </button>
                    )}
                    {selected.status === 'live' && (
                      <button type="button" disabled={busy} onClick={() => handleQuickStatus(selected.id, 'closed')} style={secondaryBtn}>
                        Close Orders
                      </button>
                    )}
                    {selected.status === 'closed' && (
                      <button type="button" disabled={busy} onClick={() => handleQuickStatus(selected.id, 'draft')} style={secondaryBtn}>
                        Move to Draft
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
                  <button type="button" onClick={() => setSubTab('details')} style={subTab === 'details' ? primaryBtn : secondaryBtn}>
                    1. Details &amp; Fulfillment
                  </button>
                  <button type="button" onClick={() => setSubTab('items')} style={subTab === 'items' ? primaryBtn : secondaryBtn}>
                    2. Items ({selected.items.length})
                  </button>
                  <button type="button" onClick={() => setSubTab('orders')} style={subTab === 'orders' ? primaryBtn : secondaryBtn}>
                    3. Orders ({selected.orders.length})
                  </button>
                </div>

                {subTab === 'details' && (
                  <form key={selected.id} onSubmit={handleSaveDetails} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <label>
                      <div style={{ marginBottom: 4, fontWeight: 600 }}>Fundraiser Name</div>
                      <input name="name" required defaultValue={selected.name} style={inputStyle} />
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <label>
                        <div style={{ marginBottom: 4, fontWeight: 600 }}>Program Code</div>
                        <input name="programId" defaultValue={selected.programId ?? ''} style={inputStyle} />
                      </label>
                      <label>
                        <div style={{ marginBottom: 4, fontWeight: 600 }}>Goal in Dollars</div>
                        <input name="goalDollars" type="number" step="0.01" min="0" defaultValue={selected.goalCents ? (selected.goalCents / 100).toFixed(2) : ''} style={inputStyle} />
                      </label>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <label>
                        <div style={{ marginBottom: 4, fontWeight: 600 }}>Beneficiary / Cause</div>
                        <input name="beneficiary" defaultValue={selected.beneficiary} style={inputStyle} />
                      </label>
                      <label>
                        <div style={{ marginBottom: 4, fontWeight: 600 }}>Linked Guild Charity</div>
                        <select name="guildCharityId" defaultValue={selected.guildCharityId ?? ''} style={inputStyle}>
                          <option value="">Church-wide / None</option>
                          {charities.map(c => (
                            <option key={c.id} value={c.id}>{c.guildName} — {c.charityName}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label>
                      <div style={{ marginBottom: 4, fontWeight: 600 }}>Description</div>
                      <textarea name="description" rows={3} defaultValue={selected.description} style={inputStyle} />
                    </label>
                    {selected.imageUrl && (
                      <div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={selected.imageUrl} alt={selected.name} style={{ maxWidth: 280, borderRadius: 10, display: 'block', marginBottom: 6 }} />
                      </div>
                    )}
                    <label>
                      <div style={{ marginBottom: 4, fontWeight: 600 }}>Replace Cover Image (optional)</div>
                      <input name="image" type="file" accept="image/*" style={{ fontSize: 14, fontFamily: 'inherit' }} />
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                      <label>
                        <div style={{ marginBottom: 4, fontWeight: 600 }}>Start Date</div>
                        <input name="startDate" type="date" defaultValue={selected.startDate ?? ''} style={inputStyle} />
                      </label>
                      <label>
                        <div style={{ marginBottom: 4, fontWeight: 600 }}>Order Cutoff Date</div>
                        <input name="cutoffDate" type="date" defaultValue={selected.cutoffDate ?? ''} style={inputStyle} />
                      </label>
                      <label>
                        <div style={{ marginBottom: 4, fontWeight: 600 }}>Pickup / Event Date</div>
                        <input name="eventDate" type="date" defaultValue={selected.eventDate ?? ''} style={inputStyle} />
                      </label>
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input name="pickupEnabled" type="checkbox" defaultChecked={selected.pickupEnabled} />
                      <span>Allow free pickup at the church</span>
                    </label>
                    <textarea name="pickupDetails" rows={2} defaultValue={selected.pickupDetails} style={inputStyle} />
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input name="shippingEnabled" type="checkbox" defaultChecked={selected.shippingEnabled} />
                      <span>Allow flat-rate shipping</span>
                    </label>
                    <label>
                      <div style={{ marginBottom: 4, fontSize: 14 }}>Flat shipping rate (dollars)</div>
                      <input name="shippingFlatDollars" type="number" step="0.01" min="0" defaultValue={(selected.shippingFlatCents / 100).toFixed(2)} style={{ ...inputStyle, maxWidth: 180 }} />
                    </label>
                    <div>
                      <button type="submit" disabled={busy} style={primaryBtn}>{busy ? 'Saving…' : 'Save Details'}</button>
                    </div>
                  </form>
                )}

                {subTab === 'items' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                    {selected.items.length === 0 ? (
                      <p style={{ color: 'var(--muted)', margin: 0 }}>No items yet. Add the first item below.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {selected.items.map(it => (
                          <div key={it.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 12, borderRadius: 10, border: '1px solid var(--line)' }}>
                            <div>
                              <strong style={{ fontSize: 16 }}>{it.name}</strong> — <span style={{ color: '#d4a496' }}>{money(it.priceCents)}</span>
                              {it.quantityLimit !== null && <span style={{ color: 'var(--muted)', fontSize: 13 }}> · Limit: {it.quantityLimit}</span>}
                              {it.description && <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--muted)' }}>{it.description}</p>}
                            </div>
                            <button type="button" disabled={busy} onClick={() => handleDeleteItem(it.id)} style={secondaryBtn}>Remove</button>
                          </div>
                        ))}
                      </div>
                    )}

                    <form onSubmit={handleAddItem} style={{ borderTop: '1px solid var(--line)', paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <h3 style={{ margin: 0, color: '#d4a496' }}>Add an Item</h3>
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
                        <label>
                          <div style={{ marginBottom: 4, fontWeight: 600 }}>Item Name *</div>
                          <input required value={itemName} onChange={e => setItemName(e.target.value)} placeholder="e.g. Garlic & Herb Pasta (1 lb)" style={inputStyle} />
                        </label>
                        <label>
                          <div style={{ marginBottom: 4, fontWeight: 600 }}>Price (dollars) *</div>
                          <input required type="number" step="0.01" min="0" value={itemPrice} onChange={e => setItemPrice(e.target.value)} placeholder="12.00" style={inputStyle} />
                        </label>
                      </div>
                      <label>
                        <div style={{ marginBottom: 4, fontWeight: 600 }}>Description (optional)</div>
                        <input value={itemDesc} onChange={e => setItemDesc(e.target.value)} placeholder="Short details, ingredients, or tier perks" style={inputStyle} />
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <label>
                          <div style={{ marginBottom: 4, fontWeight: 600 }}>Quantity Limit (optional)</div>
                          <input type="number" min="0" value={itemLimit} onChange={e => setItemLimit(e.target.value)} placeholder="Leave blank for unlimited" style={inputStyle} />
                        </label>
                        <label>
                          <div style={{ marginBottom: 4, fontWeight: 600 }}>Sort Order</div>
                          <input type="number" value={itemSort} onChange={e => setItemSort(e.target.value)} style={inputStyle} />
                        </label>
                      </div>
                      <div>
                        <button type="submit" disabled={busy} style={primaryBtn}>{busy ? 'Adding…' : '+ Add Item'}</button>
                      </div>
                    </form>
                  </div>
                )}

                {subTab === 'orders' && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                      <div style={{ fontSize: 15 }}>
                        <strong>{selected.orders.length}</strong> order{selected.orders.length === 1 ? '' : 's'} · Total:{' '}
                        <strong style={{ color: '#d4a496' }}>
                          {money(selected.orders.filter(o => o.status !== 'canceled').reduce((s, o) => s + o.totalCents, 0))}
                        </strong>
                      </div>
                      <a
                        href={'/api/admin/fundraisers/' + encodeURIComponent(selected.id) + '/orders.csv'}
                        style={{ ...primaryBtn, textDecoration: 'none', display: 'inline-block' }}
                      >
                        Download Orders CSV
                      </a>
                    </div>

                    {selected.orders.length === 0 ? (
                      <p style={{ color: 'var(--muted)' }}>No orders yet for this fundraiser.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {selected.orders.map(o => (
                          <div key={o.id} style={{ padding: 14, borderRadius: 10, border: '1px solid var(--line)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                              <div>
                                <strong style={{ fontSize: 16 }}>{o.memberName}</strong> ·{' '}
                                <span style={{ color: 'var(--muted)', fontSize: 14 }}>{o.memberEmail}{o.memberPhone ? ' · ' + o.memberPhone : ''}</span>
                              </div>
                              <select
                                aria-label="Order fulfillment status"
                                value={o.status}
                                disabled={busy}
                                onChange={e => handleOrderStatus(o.id, e.target.value as OrderStatus)}
                                style={{ ...inputStyle, width: 'auto', minWidth: 200 }}
                              >
                                {STATUS_OPTIONS.map(opt => (
                                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                              </select>
                            </div>
                            <div style={{ marginTop: 8, fontSize: 15 }}>
                              {o.items.map(l => `${l.quantity}× ${l.itemName}`).join(', ')} — <strong>{money(o.totalCents)}</strong>{' '}
                              ({o.fulfillmentMethod === 'shipping' ? 'Shipping' : 'Church Pickup'})
                            </div>
                            {o.shippingAddress && (
                              <div style={{ fontSize: 14, color: 'var(--muted)', marginTop: 4 }}>Ship to: {o.shippingAddress}</div>
                            )}
                            {o.donorRecognitionOptIn && o.donorDisplayName && (
                              <div style={{ fontSize: 13, color: '#d4a496', marginTop: 4 }}>
                                Donor recognition opt-in: &ldquo;{o.donorDisplayName}&rdquo;
                              </div>
                            )}
                            {o.notes && <div style={{ fontSize: 14, color: 'var(--muted)', marginTop: 4 }}>Note: {o.notes}</div>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : null}
          </section>
        </div>
      )}

      {topTab === 'charities' && (
        <div className="card" style={{ padding: 20 }}>
          <h2 style={{ marginTop: 0, color: '#d4a496' }}>Guild Charities &amp; Causes</h2>
          <p style={{ color: 'var(--muted)', marginTop: 0 }}>
            Pair each Guild with its community charity or cause (for example, Animal Guild → Purple Paws). You can link any fundraiser to a Guild charity.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
            {charities.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>No Guild charities added yet.</p>
            ) : (
              charities.map(c => (
                <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 12, borderRadius: 10, border: '1px solid var(--line)' }}>
                  <div>
                    <strong>{c.guildName}</strong> → <span style={{ color: '#d4a496' }}>{c.charityName}</span>
                    {c.notes && <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--muted)' }}>{c.notes}</p>}
                  </div>
                  <button type="button" disabled={busy} onClick={() => handleDeleteBank('charity', c.id)} style={secondaryBtn}>Remove</button>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleAddCharity} style={{ borderTop: '1px solid var(--line)', paddingTop: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <input required value={gcGuild} onChange={e => setGcGuild(e.target.value)} placeholder="Guild name (e.g. Animal Guild)" style={inputStyle} />
            <input required value={gcCharity} onChange={e => setGcCharity(e.target.value)} placeholder="Partner charity / cause (e.g. Purple Paws)" style={inputStyle} />
            <input value={gcNotes} onChange={e => setGcNotes(e.target.value)} placeholder="Notes (optional)" style={{ ...inputStyle, gridColumn: '1 / -1' }} />
            <div>
              <button type="submit" disabled={busy} style={primaryBtn}>+ Add Guild Charity</button>
            </div>
          </form>
        </div>
      )}

      {topTab === 'ideas' && (
        <div className="card" style={{ padding: 20 }}>
          <h2 style={{ marginTop: 0, color: '#d4a496' }}>Future Fundraisers Idea Bank</h2>
          <p style={{ color: 'var(--muted)', marginTop: 0 }}>
            A shared parking lot for future fundraiser concepts across The Old Church and every Guild.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
            {ideas.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>No future ideas logged yet.</p>
            ) : (
              ideas.map(id => (
                <div key={id.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 12, borderRadius: 10, border: '1px solid var(--line)' }}>
                  <div>
                    <strong>{id.title}</strong>
                    {(id.guildName || id.charityName) && (
                      <span style={{ color: '#d4a496', fontSize: 14 }}> · {[id.guildName, id.charityName].filter(Boolean).join(' → ')}</span>
                    )}
                    <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>
                      {[id.format, id.estPotential, id.seasonPriority].filter(Boolean).join(' · ')}
                    </div>
                    {id.notes && <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--muted)' }}>{id.notes}</p>}
                  </div>
                  <button type="button" disabled={busy} onClick={() => handleDeleteBank('idea', id.id)} style={secondaryBtn}>Remove</button>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleAddIdea} style={{ borderTop: '1px solid var(--line)', paddingTop: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <input required value={ideaTitle} onChange={e => setIdeaTitle(e.target.value)} placeholder="Fundraiser idea title *" style={{ ...inputStyle, gridColumn: '1 / -1' }} />
            <input value={ideaGuild} onChange={e => setIdeaGuild(e.target.value)} placeholder="Guild or Church program" style={inputStyle} />
            <input value={ideaCharity} onChange={e => setIdeaCharity(e.target.value)} placeholder="Charity / cause" style={inputStyle} />
            <input value={ideaFormat} onChange={e => setIdeaFormat(e.target.value)} placeholder="Format (Pre-Order, Event, Collab…)" style={inputStyle} />
            <input value={ideaSeason} onChange={e => setIdeaSeason(e.target.value)} placeholder="Season / priority (e.g. Autumn 2027)" style={inputStyle} />
            <input value={ideaPotential} onChange={e => setIdeaPotential(e.target.value)} placeholder="Estimated potential (optional)" style={inputStyle} />
            <input value={ideaNotes} onChange={e => setIdeaNotes(e.target.value)} placeholder="Notes (optional)" style={inputStyle} />
            <div>
              <button type="submit" disabled={busy} style={primaryBtn}>+ Add Idea</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
