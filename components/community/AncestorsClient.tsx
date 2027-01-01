'use client'

import { useState } from 'react'
import { Card, H2, btn, muted, link } from '@/components/community/ui'
import {
  ANCESTOR_ARCHIVE_RESOURCES,
  ANCESTOR_RESOURCE_KIND_LABEL,
  PLACE_RESEARCH_PROMPTS,
  REMEMBRANCE_KINDS,
  type AncestorRemembrance,
  type AncestorResourceKind,
  type RemembranceKind,
} from '@/lib/community/ancestors'

type AncestorCodexItem = {
  id: string
  name: string
  summary: string
  href: string
}

type Props = {
  initialRemembrances: AncestorRemembrance[]
  defaultRegionHint: string
  historicalContextEntries: AncestorCodexItem[]
  ancestralPracticeEntries: AncestorCodexItem[]
}

const DECADES = ['1790s', '1800s', '1820s', '1840s', '1850s', '1860s', '1870s', '1880s', '1890s', '1900s', '1910s', '1920s', '1930s', '1940s', '1950s']

export default function AncestorsClient({
  initialRemembrances,
  defaultRegionHint,
  historicalContextEntries,
  ancestralPracticeEntries,
}: Props) {
  // Place & Era Explorer state
  const [town, setTown] = useState('')
  const [county, setCounty] = useState('')
  const [stateRegion, setStateRegion] = useState(defaultRegionHint)
  const [decade, setDecade] = useState('1880s')
  const [bosStatus, setBosStatus] = useState<Record<string, string>>({})

  // Personal Ancestor Altar / Remembrances state
  const [remembrances, setRemembrances] = useState<AncestorRemembrance[]>(initialRemembrances)
  const [honoredName, setHonoredName] = useState('')
  const [relationship, setRelationship] = useState('')
  const [kind, setKind] = useState<RemembranceKind>('beloved_dead')
  const [remembranceDate, setRemembranceDate] = useState('')
  const [annualRecurrence, setAnnualRecurrence] = useState(true)
  const [placeNote, setPlaceNote] = useState('')
  const [eraNote, setEraNote] = useState('')
  const [offeringNote, setOfferingNote] = useState('')
  const [storyNote, setStoryNote] = useState('')
  const [remMsg, setRemMsg] = useState<string | null>(null)
  const [remSaving, setRemSaving] = useState(false)

  const placeQuery = [town, county, stateRegion].map(s => s.trim()).filter(Boolean).join(', ')
  const chroniclingUrl =
    'https://chroniclingamerica.loc.gov/search/pages/results/?proxtext=' +
    encodeURIComponent([town, county, stateRegion].filter(Boolean).join(' ') || 'Michigan')
  const sanbornUrl =
    'https://www.loc.gov/collections/sanborn-maps/?q=' +
    encodeURIComponent([town, stateRegion].filter(Boolean).join(' ') || 'Michigan')

  async function savePromptToBos(promptId: string, title: string, template: string) {
    setBosStatus(prev => ({ ...prev, [promptId]: 'Saving…' }))
    const header = placeQuery ? 'Place Focus: ' + placeQuery + ' (' + decade + ')\n\n' : 'Era Focus: ' + decade + '\n\n'
    try {
      const res = await fetch('/api/community/ancestors/save-to-bos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Ancestor Research: ' + title + (placeQuery ? ' — ' + placeQuery : ''),
          body: header + template,
        }),
      })
      const data = await res.json()
      setBosStatus(prev => ({
        ...prev,
        [promptId]: res.ok && data.ok ? '✓ Saved to Book of Shadows' : data.message || 'Could not save',
      }))
    } catch {
      setBosStatus(prev => ({ ...prev, [promptId]: 'We couldn’t connect just now. Please check your internet connection and try again.' }))
    }
  }

  async function handleAddRemembrance(e: React.FormEvent) {
    e.preventDefault()
    setRemSaving(true)
    setRemMsg(null)
    try {
      const res = await fetch('/api/community/ancestors/remembrances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          honoredName,
          relationship: relationship || null,
          kind,
          remembranceDate: remembranceDate || null,
          annualRecurrence,
          placeNote: placeNote || null,
          eraNote: eraNote || null,
          offeringNote: offeringNote || null,
          storyNote: storyNote || null,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setRemMsg(data.error || 'Could not save remembrance.')
      } else {
        if (data.item) setRemembrances(prev => [data.item, ...prev])
        setHonoredName('')
        setRelationship('')
        setRemembranceDate('')
        setPlaceNote('')
        setEraNote('')
        setOfferingNote('')
        setStoryNote('')
        setRemMsg('Saved privately to your Ancestor Altar log.')
      }
    } catch {
      setRemMsg('The connection was interrupted while saving. Please check your internet connection and try again.')
    } finally {
      setRemSaving(false)
    }
  }

  async function handleDeleteRemembrance(id: string) {
    const res = await fetch('/api/community/ancestors/remembrances?id=' + encodeURIComponent(id), { method: 'DELETE' })
    if (res.ok) setRemembrances(prev => prev.filter(r => r.id !== id))
  }

  const kindsOrder: AncestorResourceKind[] = ['maps', 'newspapers', 'census', 'local_history', 'cemeteries']

  return (
    <div>
      {/* Free Core Banner */}
      <Card style={{ background: 'var(--raised)', borderColor: 'var(--accent)' }}>
        <strong style={{ color: 'var(--accent)' }}>Free Ancestor Core:</strong>{' '}
        Research the <strong>people, places, and everyday history</strong> of where your ancestors lived — no paid genealogy subscriptions or tree files required. Everything you save here stays strictly private to your account (not even admins can read your personal remembrance log or Book of Shadows).
      </Card>

      {/* 1. Place & Era Historical-Context Explorer */}
      <H2>1. Place &amp; Era Historical-Context Explorer</H2>
      <Card>
        <p style={{ marginTop: 0, ...muted }}>
          Enter a town, county, state/province, and decade to generate targeted free archive searches and historical prompts.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          <label style={{ fontSize: 14 }}>
            Town / City
            <input
              value={town}
              onChange={e => setTown(e.target.value)}
              placeholder="e.g., Horton"
              style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
            />
          </label>
          <label style={{ fontSize: 14 }}>
            County
            <input
              value={county}
              onChange={e => setCounty(e.target.value)}
              placeholder="e.g., Jackson County"
              style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
            />
          </label>
          <label style={{ fontSize: 14 }}>
            State / Province / Country
            <input
              value={stateRegion}
              onChange={e => setStateRegion(e.target.value)}
              placeholder="e.g., Michigan"
              style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
            />
          </label>
          <label style={{ fontSize: 14 }}>
            Decade / Era
            <select
              value={decade}
              onChange={e => setDecade(e.target.value)}
              style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
            >
              {DECADES.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
        </div>

        <div style={{ marginTop: 12, padding: 10, borderRadius: 8, background: 'var(--raised)', fontSize: 13 }}>
          <strong>Historian’s Boundary Reminder:</strong> County and township lines changed often in the 18th and 19th centuries. Always check which parent county governed{' '}
          <strong>{placeQuery || 'your target town'}</strong> during the <strong>{decade}</strong>.
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
          <a href={chroniclingUrl} target="_blank" rel="noreferrer" style={{ ...btn, textDecoration: 'none', fontSize: 14 }}>
            Search Chronicling America ({placeQuery || 'US Newspapers'}) ↗
          </a>
          <a href={sanbornUrl} target="_blank" rel="noreferrer" style={{ ...btn, background: 'var(--surface)', color: 'var(--accent)', border: '1px solid var(--accent)', textDecoration: 'none', fontSize: 14 }}>
            Search Sanborn Fire Insurance Maps ↗
          </a>
        </div>

        <div style={{ marginTop: 18, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
          {kindsOrder.map(k => {
            const list = ANCESTOR_ARCHIVE_RESOURCES.filter(r => r.kind === k)
            return (
              <div key={k} style={{ padding: 12, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)' }}>
                <strong style={{ color: 'var(--accent)' }}>{ANCESTOR_RESOURCE_KIND_LABEL[k]}</strong>
                <ul style={{ paddingLeft: 16, margin: '8px 0 0', fontSize: 14 }}>
                  {list.map(r => (
                    <li key={r.id} style={{ marginBottom: 8 }}>
                      <a href={r.url} target="_blank" rel="noreferrer" style={link}>{r.title} ↗</a>
                      <div style={{ ...muted, fontSize: 12 }}>{r.eraNote} — {r.description}</div>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </Card>

      {/* 2. Guided Place-History Research Prompts */}
      <H2>2. Guided Place-History Research Prompts</H2>
      <p style={{ ...muted, marginTop: 0 }}>
        Practical historian prompts covering county records, cemeteries, newspapers, local land history, and oral history. Save any template directly into your private Book of Shadows with one tap.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12, marginBottom: 20 }}>
        {PLACE_RESEARCH_PROMPTS.map(p => (
          <Card key={p.id} style={{ marginBottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase' }}>{p.categoryLabel}</div>
              <h3 style={{ margin: '4px 0 8px' }}>{p.title}</h3>
              <p style={{ fontSize: 14, marginTop: 0 }}>{p.prompt}</p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 }}>
              <button
                type="button"
                onClick={() => savePromptToBos(p.id, p.title, p.bosTemplate)}
                style={{ ...btn, fontSize: 13, padding: '6px 12px' }}
              >
                Save to Book of Shadows
              </button>
              <a href={'/community/resources/ancestor/' + p.codexId} style={{ ...link, fontSize: 13 }}>
                Read Compendium guide →
              </a>
              {bosStatus[p.id] ? <span style={{ fontSize: 12, color: '#15803d', fontWeight: 600 }}>{bosStatus[p.id]}</span> : null}
            </div>
          </Card>
        ))}
      </div>

      {/* 3. Personal Ancestor Altar & Private Remembrance Dates */}
      <H2>3. Personal Ancestor Altar — Honored Names &amp; Remembrance Dates</H2>
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <p style={{ margin: 0, ...muted }}>
            Only you can see what you write here. Honor ancestors of blood, chosen family, craft, or land.
          </p>
          {remembrances.some(r => r.remembranceDate) ? (
            <a
              href="/api/community/ancestors/remembrances?format=ics"
              style={{ ...btn, background: 'var(--surface)', color: 'var(--accent)', border: '1px solid var(--accent)', textDecoration: 'none', fontSize: 13 }}
            >
              Download .ics Calendar ↓
            </a>
          ) : null}
        </div>

        <form onSubmit={handleAddRemembrance} style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            <label style={{ fontSize: 14 }}>
              Honored Name or Title *
              <input
                required
                value={honoredName}
                onChange={e => setHonoredName(e.target.value)}
                placeholder="e.g., Grandmother Rose / Unknown Midwives of 1880s"
                style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
              />
            </label>
            <label style={{ fontSize: 14 }}>
              Relationship / Lineage (optional)
              <input
                value={relationship}
                onChange={e => setRelationship(e.target.value)}
                placeholder="e.g., Chosen family, Craft mentor, Great-uncle"
                style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
              />
            </label>
            <label style={{ fontSize: 14 }}>
              Remembrance Kind
              <select
                value={kind}
                onChange={e => setKind(e.target.value as RemembranceKind)}
                style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
              >
                {REMEMBRANCE_KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 14 }}>
              Remembrance Date (optional)
              <input
                type="date"
                value={remembranceDate}
                onChange={e => setRemembranceDate(e.target.value)}
                style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
              />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            <label style={{ fontSize: 14 }}>
              Place Lived (optional)
              <input
                value={placeNote}
                onChange={e => setPlaceNote(e.target.value)}
                placeholder="e.g., Jackson County, Michigan"
                style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
              />
            </label>
            <label style={{ fontSize: 14 }}>
              Era / Decades (optional)
              <input
                value={eraNote}
                onChange={e => setEraNote(e.target.value)}
                placeholder="e.g., 1870s–1930s"
                style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
              />
            </label>
            <label style={{ fontSize: 14 }}>
              Altar Offering / Light (optional)
              <input
                value={offeringNote}
                onChange={e => setOfferingNote(e.target.value)}
                placeholder="e.g., Cool water, black tea, rosemary"
                style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
              />
            </label>
          </div>

          <label style={{ fontSize: 14 }}>
            Memory, Recipe, or Story Note (optional)
            <textarea
              rows={2}
              value={storyNote}
              onChange={e => setStoryNote(e.target.value)}
              placeholder="A favorite saying, song, craft skill, or historical detail…"
              style={{ display: 'block', width: '100%', padding: 8, marginTop: 4, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--fg)' }}
            />
          </label>

          <label style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" checked={annualRecurrence} onChange={e => setAnnualRecurrence(e.target.checked)} />
            Repeat annually on .ics calendar export
          </label>

          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="submit" disabled={remSaving} style={btn}>Add to Private Ancestor Altar</button>
            {remMsg ? <span style={{ fontSize: 14, color: 'var(--accent)' }}>{remMsg}</span> : null}
          </div>
        </form>

        {remembrances.length > 0 ? (
          <div style={{ marginTop: 18, display: 'grid', gap: 10 }}>
            {remembrances.map(r => (
              <div key={r.id} style={{ padding: 12, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--raised)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  <div>
                    <strong style={{ fontSize: 16 }}>{r.honoredName}</strong>
                    {r.relationship ? <span style={muted}> · {r.relationship}</span> : null}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600 }}>
                    {r.remembranceDate ? r.remembranceDate : 'Undated'}{' '}
                    <button
                      type="button"
                      onClick={() => handleDeleteRemembrance(r.id)}
                      style={{ marginLeft: 10, fontSize: 12, background: 'none', border: 'none', color: '#b91c1c', cursor: 'pointer', textDecoration: 'underline' }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
                {(r.placeNote || r.eraNote) ? (
                  <div style={{ ...muted, fontSize: 13, marginTop: 4 }}>
                    {[r.placeNote, r.eraNote].filter(Boolean).join(' · ')}
                  </div>
                ) : null}
                {r.offeringNote ? <div style={{ fontSize: 13, marginTop: 4 }}><strong>Offering:</strong> {r.offeringNote}</div> : null}
                {r.storyNote ? <p style={{ fontSize: 14, margin: '6px 0 0' }}>{r.storyNote}</p> : null}
              </div>
            ))}
          </div>
        ) : (
          <p style={{ ...muted, marginTop: 14 }}>Your private Ancestor Altar is quiet for now. You’re welcome to add the name of someone you honor or a date you wish to remember.</p>
        )}
      </Card>

      {/* 4. Ancestor & Place-History Compendium Guide (All 25 Entries) */}
      <H2>4. Ancestor &amp; Place-History Compendium Guide ({historicalContextEntries.length + ancestralPracticeEntries.length} Entries)</H2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 14 }}>
        <Card style={{ marginBottom: 0 }}>
          <h3 style={{ marginTop: 0, color: 'var(--accent)' }}>Historical Context Research ({historicalContextEntries.length})</h3>
          <ul style={{ paddingLeft: 18, margin: 0 }}>
            {historicalContextEntries.map(e => (
              <li key={e.id} style={{ marginBottom: 8 }}>
                <a href={e.href} style={{ ...link, fontWeight: 600 }}>{e.name}</a>
                <div style={{ ...muted, fontSize: 13 }}>{e.summary}</div>
              </li>
            ))}
          </ul>
        </Card>
        <Card style={{ marginBottom: 0 }}>
          <h3 style={{ marginTop: 0, color: 'var(--accent)' }}>Ancestral Practice &amp; Remembrance ({ancestralPracticeEntries.length})</h3>
          <ul style={{ paddingLeft: 18, margin: 0 }}>
            {ancestralPracticeEntries.map(e => (
              <li key={e.id} style={{ marginBottom: 8 }}>
                <a href={e.href} style={{ ...link, fontWeight: 600 }}>{e.name}</a>
                <div style={{ ...muted, fontSize: 13 }}>{e.summary}</div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
