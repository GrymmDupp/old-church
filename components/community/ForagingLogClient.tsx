'use client'
import { useMemo, useState } from 'react'
import {
  FORAGING_SAFETY_BANNER,
  HABITAT_OPTIONS,
  SEASON_OPTIONS,
  CONFIDENCE_OPTIONS,
  VERIFICATION_CHECKLIST,
  seasonFromDate,
  type ForageCodexOption,
  type ForagingConfidence,
  type ForagingHabitat,
  type ForagingKind,
  type ForagingLogEntry,
  type ForagingSeason,
} from '@/lib/community/foraging'
import { card as cardStyle, btn, input, muted, link } from './ui'
import { EntryPhotos, PendingPhotoPicker, optimizeForagingPhoto } from './ForagingPhotos'
import { MAX_FORAGING_PHOTO_BYTES, MAX_FORAGING_PHOTOS } from '@/lib/community/foraging'
import ShareToHearthButton from '@/components/community/social/ShareToHearthButton'

export default function ForagingLogClient({
  initialEntries,
  codexOptions,
  toxicPlants,
  defaultUsdaZone,
  hemisphere,
  todayIso,
}: {
  initialEntries: ForagingLogEntry[]
  codexOptions: ForageCodexOption[]
  toxicPlants: ForageCodexOption[]
  defaultUsdaZone: string | null
  hemisphere: 'north' | 'south'
  todayIso: string
}) {
  const [entries, setEntries] = useState<ForagingLogEntry[]>(initialEntries)
  const [showForm, setShowForm] = useState(false)
  const [showToxicDrawer, setShowToxicDrawer] = useState(false)
  const [toxicSearch, setToxicSearch] = useState('')

  // Filters
  const [filterSeason, setFilterSeason] = useState<string>('all')
  const [filterKind, setFilterKind] = useState<string>('all')
  const [filterText, setFilterText] = useState('')

  // Form state
  const [plantQuery, setPlantQuery] = useState('')
  const [codexEntryId, setCodexEntryId] = useState<string>('')
  const [unidentifiedName, setUnidentifiedName] = useState('')
  const [observedOn, setObservedOn] = useState(todayIso)
  const [kind, setKind] = useState<ForagingKind>('observed')
  const [habitat, setHabitat] = useState<ForagingHabitat>('woodland')
  const [locationNote, setLocationNote] = useState('')
  const [usdaZone, setUsdaZone] = useState(defaultUsdaZone ?? '')
  const [season, setSeason] = useState<ForagingSeason>(seasonFromDate(todayIso, hemisphere))
  const [weatherNote, setWeatherNote] = useState('')
  const [confidence, setConfidence] = useState<ForagingConfidence>('likely')
  const [verifiedChecks, setVerifiedChecks] = useState<string[]>([])
  const [notes, setNotes] = useState('')
  const [tagsRaw, setTagsRaw] = useState('')

  // Legacy single private photo (member-work vault) is still displayed on older entries.
  // New entries attach up to 6 private photos in the owner-only foraging-photos bucket.
  const [pendingPhotos, setPendingPhotos] = useState<File[]>([])
  const [photoNotice, setPhotoNotice] = useState<string | null>(null)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)

  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const codexById = useMemo(() => {
    const m = new Map<string, ForageCodexOption>()
    for (const o of codexOptions) m.set(o.id, o)
    return m
  }, [codexOptions])

  const selectedCodex = codexEntryId ? codexById.get(codexEntryId) ?? null : null

  const filteredCodexOptions = useMemo(() => {
    const q = plantQuery.trim().toLowerCase()
    if (!q) return codexOptions.slice(0, 40)
    return codexOptions.filter(o =>
      o.name.toLowerCase().includes(q)
      || o.aliases.some(a => a.toLowerCase().includes(q))
      || o.summary.toLowerCase().includes(q)
    ).slice(0, 40)
  }, [codexOptions, plantQuery])

  const filteredToxic = useMemo(() => {
    const q = toxicSearch.trim().toLowerCase()
    if (!q) return toxicPlants
    return toxicPlants.filter(t =>
      t.name.toLowerCase().includes(q)
      || t.aliases.some(a => a.toLowerCase().includes(q))
      || (t.warning ?? '').toLowerCase().includes(q)
    )
  }, [toxicPlants, toxicSearch])

  const filteredEntries = useMemo(() => {
    const q = filterText.trim().toLowerCase()
    return entries.filter(e => {
      if (filterSeason !== 'all' && e.season !== filterSeason) return false
      if (filterKind !== 'all' && e.kind !== filterKind) return false
      if (!q) return true
      const c = e.codexEntryId ? codexById.get(e.codexEntryId) : null
      return (c?.name.toLowerCase().includes(q) ?? false)
        || (e.unidentifiedName?.toLowerCase().includes(q) ?? false)
        || (e.locationNote?.toLowerCase().includes(q) ?? false)
        || (e.notes?.toLowerCase().includes(q) ?? false)
        || e.tags.some(t => t.includes(q))
    })
  }, [entries, filterSeason, filterKind, filterText, codexById])

  function toggleCheck(id: string) {
    setVerifiedChecks(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  async function uploadPendingPhotos(entryId: string, files: File[]): Promise<{ photos: ForagingLogEntry['photos']; failed: number; message: string | null }> {
    let photos: ForagingLogEntry['photos'] = []
    let failed = 0
    let message: string | null = null
    for (const f of files.slice(0, MAX_FORAGING_PHOTOS)) {
      try {
        const blob = await optimizeForagingPhoto(f)
        if (blob.size > MAX_FORAGING_PHOTO_BYTES) { failed++; message = 'A photo exceeded the 10 MB limit.'; continue }
        const fd = new FormData()
        fd.append('entryId', entryId)
        fd.append('file', blob, blob.type === 'image/jpeg' ? 'photo.jpg' : f.name)
        const res = await fetch('/api/community/foraging/photos', { method: 'POST', body: fd })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.ok) { failed++; message = data.message ?? 'A photo could not be uploaded.'; continue }
        photos = data.photos ?? photos
      } catch {
        failed++
        message = 'A photo could not be uploaded.'
      }
    }
    return { photos, failed, message }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setErrorMsg(null)
    setPhotoNotice(null)
    try {
      const tags = tagsRaw.split(',').map(s => s.trim()).filter(Boolean)
      const res = await fetch('/api/community/foraging', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          observedOn,
          kind,
          codexEntryId: codexEntryId || null,
          unidentifiedName: unidentifiedName.trim() || null,
          photoUploadId: null,
          habitat,
          locationNote: locationNote.trim() || null,
          usdaZone: usdaZone.trim() || null,
          season,
          weatherNote: weatherNote.trim() || null,
          confidence,
          verifiedChecks,
          notes: notes.trim() || null,
          tags,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setErrorMsg(data.message ?? 'Could not save sighting.')
        return
      }
      let saved: ForagingLogEntry = { ...data.entry, photos: data.entry.photos ?? [] }
      if (pendingPhotos.length) {
        setUploadingPhoto(true)
        const up = await uploadPendingPhotos(saved.id, pendingPhotos)
        setUploadingPhoto(false)
        saved = { ...saved, photos: up.photos }
        if (up.failed) {
          setPhotoNotice(
            (up.message ?? 'Some photos could not be uploaded.') +
            ' We’ve saved your sighting, and you can add photos from its card on this page.'
          )
        }
      }
      setEntries(prev => [saved, ...prev])
      // Reset form
      setCodexEntryId('')
      setPlantQuery('')
      setUnidentifiedName('')
      setLocationNote('')
      setWeatherNote('')
      setNotes('')
      setTagsRaw('')
      setVerifiedChecks([])
      setPendingPhotos([])
      setShowForm(false)
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveToBos(id: string) {
    setBusyId(id)
    try {
      const res = await fetch('/api/community/foraging/' + id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_to_bos' }),
      })
      const data = await res.json()
      if (res.ok && data.ok) {
        setEntries(prev => prev.map(x => x.id === id ? { ...x, journalEntryId: data.journalEntryId } : x))
      }
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id)
    try {
      const res = await fetch('/api/community/foraging/' + id, { method: 'DELETE' })
      if (res.ok) setEntries(prev => prev.filter(x => x.id !== id))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      {/* Strict Safety Banner — always visible */}
      <div
        role="note"
        aria-label="Foraging safety warning"
        style={{
          ...cardStyle,
          borderColor: '#c95c5c',
          background: 'rgba(180, 56, 56, 0.12)',
        }}
      >
        <strong style={{ color: '#f3a6a6', display: 'block', marginBottom: 4 }}>
          Safety First — Manual Identification Only
        </strong>
        <p style={{ margin: 0, fontSize: 14 }}>{FORAGING_SAFETY_BANNER}</p>
      </div>

      {/* Action bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20, alignItems: 'center' }}>
        <button type="button" onClick={() => setShowForm(s => !s)} style={btn}>
          {showForm ? 'Close Form' : '+ New Sighting'}
        </button>
        <button
          type="button"
          onClick={() => setShowToxicDrawer(s => !s)}
          style={{ ...btn, background: 'var(--surface)', color: '#f3a6a6', border: '1px solid #c95c5c' }}
        >
          {showToxicDrawer ? 'Hide Toxic Look-Alikes' : `Toxic Look-Alike Warnings (${toxicPlants.length})`}
        </button>
      </div>

      {/* 70 Toxic Compendium Warnings Reference Drawer */}
      {showToxicDrawer && (
        <div style={{ ...cardStyle, borderColor: '#c95c5c' }}>
          <strong style={{ color: '#f3a6a6', fontSize: 17 }}>
            {toxicPlants.length} Toxic &amp; Baneful Plants in the Compendium
          </strong>
          <p style={{ ...muted, margin: '4px 0 12px' }}>
            Reading aid from our Compendium only (never generated from photos). Study regional look-alikes before any harvest.
          </p>
          <input
            type="search"
            value={toxicSearch}
            onChange={e => setToxicSearch(e.target.value)}
            placeholder="Filter toxic plants by name (e.g. hemlock, nightshade, lily)…"
            style={{ ...input, marginBottom: 12 }}
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10, maxHeight: 340, overflowY: 'auto' }}>
            {filteredToxic.map(t => (
              <div key={t.id} style={{ padding: 10, borderRadius: 'var(--radius)', border: '1px solid rgba(201,92,92,0.45)', background: 'var(--bg)' }}>
                <a href={t.href} style={{ color: '#f3a6a6', fontWeight: 600, fontSize: 14 }}>{t.name}</a>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                  {t.warning ?? 'Toxic · do not ingest'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* New Sighting Form */}
      {showForm && (
        <form onSubmit={handleCreate} style={{ ...cardStyle, borderColor: 'var(--accent)' }}>
          <strong style={{ color: 'var(--accent)', fontSize: 18, display: 'block', marginBottom: 12 }}>
            Log a Private Foraging Sighting
          </strong>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            <div>
              <label htmlFor="fg-codex-search" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>
                Link Compendium plant / fungi / ecology entry (optional)
              </label>
              <input
                id="fg-codex-search"
                type="search"
                value={plantQuery}
                onChange={e => setPlantQuery(e.target.value)}
                placeholder="Type to filter Compendium entries…"
                style={{ ...input, marginBottom: 6 }}
              />
              <select
                aria-label="Choose Compendium entry"
                value={codexEntryId}
                onChange={e => setCodexEntryId(e.target.value)}
                style={input}
              >
                <option value="">— None / Unidentified —</option>
                {filteredCodexOptions.map(o => (
                  <option key={o.id} value={o.id}>
                    {o.name}{o.toxic ? ' [TOXIC — DO NOT INGEST]' : ''} ({o.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="fg-unid" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>
                Or free-text name / unidentified description
              </label>
              <input
                id="fg-unid"
                type="text"
                maxLength={120}
                value={unidentifiedName}
                onChange={e => setUnidentifiedName(e.target.value)}
                placeholder="e.g. White umbel by creek (studying)"
                style={input}
              />
            </div>
          </div>

          {selectedCodex?.toxic && (
            <div style={{ marginTop: 12, padding: 12, borderRadius: 'var(--radius)', border: '1px solid #c95c5c', background: 'rgba(180, 56, 56, 0.15)' }}>
              <strong style={{ color: '#f3a6a6' }}>Toxic · Do Not Ingest — {selectedCodex.name}</strong>
              <p style={{ margin: '4px 0 0', fontSize: 13 }}>{selectedCodex.warning}</p>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14, marginTop: 14 }}>
            <div>
              <label htmlFor="fg-date" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>Date observed</label>
              <input
                id="fg-date"
                type="date"
                value={observedOn}
                onChange={e => {
                  setObservedOn(e.target.value)
                  setSeason(seasonFromDate(e.target.value, hemisphere))
                }}
                style={input}
              />
            </div>
            <div>
              <label htmlFor="fg-kind" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>Action</label>
              <select id="fg-kind" value={kind} onChange={e => setKind(e.target.value as ForagingKind)} style={input}>
                <option value="observed">Observed only (left untouched)</option>
                <option value="harvested">Harvested (small, ethical amount)</option>
              </select>
            </div>
            <div>
              <label htmlFor="fg-season" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>Season</label>
              <select id="fg-season" value={season} onChange={e => setSeason(e.target.value as ForagingSeason)} style={input}>
                {SEASON_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="fg-habitat" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>Habitat</label>
              <select id="fg-habitat" value={habitat} onChange={e => setHabitat(e.target.value as ForagingHabitat)} style={input}>
                {HABITAT_OPTIONS.map(h => <option key={h.value} value={h.value}>{h.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="fg-usda" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>USDA Zone (private)</label>
              <input
                id="fg-usda"
                type="text"
                value={usdaZone}
                onChange={e => setUsdaZone(e.target.value)}
                placeholder="e.g. 6a"
                maxLength={4}
                style={input}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, marginTop: 14 }}>
            <div>
              <label htmlFor="fg-loc" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>
                Private location note (never GPS, never shared)
              </label>
              <input
                id="fg-loc"
                type="text"
                maxLength={500}
                value={locationNote}
                onChange={e => setLocationNote(e.target.value)}
                placeholder="e.g. Shaded south edge near the creek bend"
                style={input}
              />
            </div>
            <div>
              <label htmlFor="fg-weather" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>
                Weather / soil note
              </label>
              <input
                id="fg-weather"
                type="text"
                maxLength={200}
                value={weatherNote}
                onChange={e => setWeatherNote(e.target.value)}
                placeholder="e.g. Cool morning after light rain"
                style={input}
              />
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <label htmlFor="fg-conf" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>
              Identification confidence
            </label>
            <select id="fg-conf" value={confidence} onChange={e => setConfidence(e.target.value as ForagingConfidence)} style={input}>
              {CONFIDENCE_OPTIONS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>

          <fieldset style={{ marginTop: 14, border: '1px solid var(--line)', borderRadius: 'var(--radius)', padding: 12 }}>
            <legend style={{ fontSize: 13, color: 'var(--accent)', padding: '0 6px' }}>Verification checklist</legend>
            <div style={{ display: 'grid', gap: 6 }}>
              {VERIFICATION_CHECKLIST.map(item => (
                <label key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={verifiedChecks.includes(item.id)}
                    onChange={() => toggleCheck(item.id)}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div style={{ marginTop: 14 }}>
            <PendingPhotoPicker files={pendingPhotos} onChange={setPendingPhotos} disabled={saving || uploadingPhoto} />
          </div>

          <div style={{ marginTop: 14 }}>
            <label htmlFor="fg-notes" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>
              Field &amp; harvest notes (private)
            </label>
            <textarea
              id="fg-notes"
              rows={3}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Leaf arrangement, scent, stem shape, surrounding plants, or ethical harvest notes…"
              style={{ ...input, resize: 'vertical' }}
            />
          </div>

          <div style={{ marginTop: 14 }}>
            <label htmlFor="fg-tags" style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>
              Tags (comma-separated)
            </label>
            <input
              id="fg-tags"
              type="text"
              value={tagsRaw}
              onChange={e => setTagsRaw(e.target.value)}
              placeholder="e.g. seeker-28-day, spring-greens, medicinal"
              style={input}
            />
          </div>

          {errorMsg && <p style={{ color: '#f3a6a6', fontSize: 14, margin: '10px 0 0' }}>{errorMsg}</p>}

          <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
            <button type="submit" disabled={saving || uploadingPhoto} style={btn}>
              {saving ? (uploadingPhoto ? 'Saving private photos…' : 'Saving…') : 'Save Private Sighting'}
            </button>
          </div>
        </form>
      )}

      {photoNotice && (
        <div role="status" style={{ ...cardStyle, borderColor: '#d4a496', padding: 12 }}>
          <p style={{ margin: 0, fontSize: 14 }}>{photoNotice}</p>
        </div>
      )}

      {/* Filter Bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
        <input
          type="search"
          value={filterText}
          onChange={e => setFilterText(e.target.value)}
          placeholder="Search your sightings…"
          style={{ ...input, flex: '1 1 200px' }}
        />
        <select aria-label="Filter by season" value={filterSeason} onChange={e => setFilterSeason(e.target.value)} style={{ ...input, width: 'auto' }}>
          <option value="all">All seasons</option>
          {SEASON_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select aria-label="Filter by action" value={filterKind} onChange={e => setFilterKind(e.target.value)} style={{ ...input, width: 'auto' }}>
          <option value="all">Observed &amp; Harvested</option>
          <option value="observed">Observed only</option>
          <option value="harvested">Harvested</option>
        </select>
      </div>

      {/* Sightings List */}
      {filteredEntries.length === 0 ? (
        <div style={cardStyle}>
          <p style={{ margin: 0, color: 'var(--muted)' }}>
            {entries.length === 0
              ? 'Your private foraging log is empty. Tap “+ New Sighting” to record your first observation (also great for the Forager Guild 28-day Seeker log).'
              : 'We didn’t find any sightings that match your filters. Try changing your search.'}
          </p>
        </div>
      ) : (
        filteredEntries.map(entry => {
          const codex = entry.codexEntryId ? codexById.get(entry.codexEntryId) : null
          const title = codex?.name ?? entry.unidentifiedName ?? 'Field Observation'
          return (
            <div key={entry.id} style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <strong style={{ color: 'var(--accent)', fontSize: 18 }}>{title}</strong>
                  <span style={{ ...muted, marginLeft: 10 }}>{entry.observedOn}</span>
                  <span style={{ marginLeft: 8, fontSize: 12, padding: '2px 8px', borderRadius: 999, border: '1px solid var(--line)', color: 'var(--muted)' }}>
                    {entry.kind === 'harvested' ? 'Harvested' : 'Observed'}
                  </span>
                  {codex?.toxic && (
                    <span style={{ marginLeft: 8, fontSize: 12, padding: '2px 8px', borderRadius: 999, border: '1px solid #c95c5c', color: '#f3a6a6' }}>
                      Toxic · do not ingest
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <ShareToHearthButton
                    compact
                    label="Share (no location)"
                    sourceKind="foraging"
                    defaultGuildSlug="guilds-forager-guild"
                    sourceMeta={{
                      label: title,
                      detail: [entry.kind === 'harvested' ? 'Harvested' : 'Observed', entry.season, entry.usdaZone ? 'Zone ' + entry.usdaZone : null].filter(Boolean).join(' · '),
                    }}
                    defaultBody={'Spotted ' + title + (entry.season ? ' (' + entry.season + ')' : '') + (entry.usdaZone ? ' in Zone ' + entry.usdaZone : '') + '. Please don’t eat anything wild unless you’re completely certain of what it is.'}
                    privacyNote="Location stripped automatically — your exact foraging spot, GPS coordinates, and private location notes are NEVER shared."
                  />
                  {entry.journalEntryId ? (
                    <a href="/community/book-of-shadows" style={{ ...link, fontSize: 13 }}>In Book of Shadows →</a>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => handleSaveToBos(entry.id)}
                      style={{ background: 'none', border: '1px solid var(--line)', borderRadius: 4, padding: '4px 10px', color: 'var(--accent)', fontSize: 12, cursor: 'pointer' }}
                    >
                      Save to Book of Shadows
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === entry.id}
                    onClick={() => handleDelete(entry.id)}
                    style={{ background: 'none', border: 'none', color: 'var(--muted)', fontSize: 12, cursor: 'pointer' }}
                  >
                    Delete
                  </button>
                </div>
              </div>

              {codex?.toxic && codex.warning && (
                <p style={{ margin: '8px 0 0', fontSize: 13, color: '#f3a6a6' }}>{codex.warning}</p>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', marginTop: 8, fontSize: 13, color: 'var(--muted)' }}>
                {entry.season && <span>Season: <strong style={{ color: 'var(--fg)' }}>{entry.season}</strong></span>}
                {entry.habitat && <span>Habitat: <strong style={{ color: 'var(--fg)' }}>{entry.habitat}</strong></span>}
                {entry.usdaZone && <span>Zone: <strong style={{ color: 'var(--fg)' }}>{entry.usdaZone}</strong></span>}
                {entry.confidence && <span>Confidence: <strong style={{ color: 'var(--fg)' }}>{entry.confidence}</strong></span>}
                {codex && <a href={codex.href} style={link}>Compendium entry →</a>}
              </div>

              {entry.locationNote && (
                <p style={{ margin: '8px 0 0', fontSize: 14 }}>
                  <strong style={{ color: 'var(--muted)' }}>Private place note:</strong> {entry.locationNote}
                </p>
              )}
              {entry.weatherNote && (
                <p style={{ margin: '4px 0 0', fontSize: 14 }}>
                  <strong style={{ color: 'var(--muted)' }}>Weather:</strong> {entry.weatherNote}
                </p>
              )}
              {entry.notes && <p style={{ margin: '8px 0 0', fontSize: 14, whiteSpace: 'pre-wrap' }}>{entry.notes}</p>}

              {entry.photoUploadId && (
                <div style={{ marginTop: 12 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={'/api/community/uploads/' + entry.photoUploadId + '/file'}
                    alt={title + ' field sighting photo'}
                    style={{ maxWidth: 320, maxHeight: 240, borderRadius: 'var(--radius)', border: '1px solid var(--line)', objectFit: 'cover' }}
                  />
                </div>
              )}

              <EntryPhotos
                entryId={entry.id}
                title={title}
                photos={entry.photos ?? []}
                onPhotosChange={photos => setEntries(prev => prev.map(x => x.id === entry.id ? { ...x, photos } : x))}
              />

              {entry.verifiedChecks.length > 0 && (
                <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {entry.verifiedChecks.map(cid => {
                    const label = VERIFICATION_CHECKLIST.find(x => x.id === cid)?.label ?? cid
                    return (
                      <span key={cid} style={{ fontSize: 11, padding: '2px 8px', borderRadius: 999, background: 'var(--bg)', border: '1px solid var(--line)', color: 'var(--muted)' }}>
                        ✓ {label}
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })
      )}
    </div>
  )
}
