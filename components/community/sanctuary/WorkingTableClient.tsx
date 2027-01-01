'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAtmosphere } from '@/components/community/atmosphere/AtmosphereProvider'
import type { SkySnapshot } from '@/lib/community/sky'
import useWorkingSupplies from '@/components/shop/WorkingSupplyList'
import type { CompendiumPickerItem, IntentionSummary } from '@/lib/community/sanctuary/compendium-picker'
import {
  WORKING_FORMATS,
  WORKING_ZONES,
  computeWorkingSafetyBadges,
  getWorkingFormatMeta,
  type SanctuaryProjectRecord,
  type WorkingFormat,
  type WorkingTableItem,
  type WorkingTableRecord,
  type WorkingTableStep,
  type WorkingZoneId,
} from '@/lib/community/sanctuary/working-table'

interface Props {
  initialTable: WorkingTableRecord | null
  initialTables: WorkingTableRecord[]
  projects: SanctuaryProjectRecord[]
  intentions: IntentionSummary[]
  initialIntentionKey: string | null
  initialPreloadItem: CompendiumPickerItem | null
  initialByZone: Record<WorkingZoneId, CompendiumPickerItem[]> | null
  sky: SkySnapshot
  experienceMode: string
  bosTitle: string
  altarAccent: string
}

const CLOTH_BG: Record<string, string> = {
  purple_gold: 'linear-gradient(155deg, rgba(66, 36, 94, 0.24), rgba(198, 161, 91, 0.12))',
  cream_beeswax: 'linear-gradient(155deg, rgba(212, 185, 130, 0.20), rgba(140, 110, 72, 0.10))',
  moss_bark: 'linear-gradient(155deg, rgba(58, 92, 66, 0.22), rgba(132, 102, 68, 0.12))',
  terracotta_copper: 'linear-gradient(155deg, rgba(168, 88, 56, 0.20), rgba(198, 146, 86, 0.12))',
  indigo_silver: 'linear-gradient(155deg, rgba(44, 58, 106, 0.24), rgba(164, 178, 206, 0.10))',
  charcoal_pewter: 'linear-gradient(155deg, rgba(58, 62, 72, 0.26), rgba(148, 154, 166, 0.10))',
}

const CANDLE_SWATCHES = [
  { name: 'Beeswax Gold', hex: '#d4a64a' },
  { name: 'Purple Door', hex: '#7b4aa8' },
  { name: 'Pure White', hex: '#f3efe6' },
  { name: 'Obsidian Black', hex: '#2a2830' },
  { name: 'Forest Green', hex: '#3d7a52' },
  { name: 'Hearth Red', hex: '#b33f3f' },
  { name: 'Rose Pink', hex: '#cf7d93' },
  { name: 'Twilight Blue', hex: '#41659e' },
  { name: 'Copper Orange', hex: '#c96f32' },
]

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export default function WorkingTableClient({
  initialTable,
  initialTables,
  projects: initialProjects,
  intentions,
  initialIntentionKey,
  initialPreloadItem,
  initialByZone,
  sky,
  experienceMode,
  bosTitle,
  altarAccent,
}: Props) {
  const { playMicro } = useAtmosphere()

  const [tables, setTables] = useState<WorkingTableRecord[]>(initialTables)
  const [projects, setProjects] = useState<SanctuaryProjectRecord[]>(initialProjects)

  // Active working table state
  const [tableId, setTableId] = useState<string | null>(initialTable?.id ?? null)
  const [title, setTitle] = useState(
    initialTable?.title ??
      (initialIntentionKey
        ? `${intentions.find(i => i.key === initialIntentionKey)?.label ?? 'Intentional'} Working`
        : 'Untitled Working Table')
  )
  const [workingFormat, setWorkingFormat] = useState<WorkingFormat>(
    initialTable?.workingFormat ?? (experienceMode === 'elder' ? 'freeform' : 'candle_working')
  )
  const [intentionKey, setIntentionKey] = useState<string | null>(
    initialTable?.intentionKey ?? initialIntentionKey ?? null
  )
  const [customIntention, setCustomIntention] = useState(initialTable?.customIntention ?? '')
  const [projectId, setProjectId] = useState<string | null>(initialTable?.projectId ?? null)
  const [status, setStatus] = useState(initialTable?.status ?? 'draft')
  const [isTemplate, setIsTemplate] = useState(initialTable?.isTemplate ?? false)
  const [timingNote, setTimingNote] = useState(
    initialTable?.timingNote ??
      `${sky.moon.phase} (${sky.moon.illuminationPct}%) · Sun in ${sky.sun.sign}${sky.nextSabbat ? ` · ${sky.nextSabbat.name} in ${sky.nextSabbat.daysUntil}d` : ''}`
  )
  const [items, setItems] = useState<WorkingTableItem[]>(() => {
    if (initialTable?.layout.items.length) return initialTable.layout.items
    if (initialPreloadItem) {
      return [
        {
          id: uid('it'),
          zone: initialPreloadItem.zone,
          kind: 'compendium',
          keeperId: initialPreloadItem.keeperId,
          name: initialPreloadItem.name,
          category: initialPreloadItem.category,
          toxic: initialPreloadItem.toxic,
          warning: initialPreloadItem.warning,
          culturalCareNotice: initialPreloadItem.culturalCareNotice,
          href: initialPreloadItem.href,
        },
      ]
    }
    return []
  })
  const [steps, setSteps] = useState<WorkingTableStep[]>(() => {
    if (initialTable?.steps.length) return initialTable.steps
    const fmt = getWorkingFormatMeta(initialTable?.workingFormat ?? (experienceMode === 'elder' ? 'freeform' : 'candle_working'))
    return fmt.starterSteps.map((text, idx) => ({ id: `step-${idx + 1}`, text, done: false }))
  })
  const [spokenWords, setSpokenWords] = useState(initialTable?.spokenWords ?? '')
  const [notes, setNotes] = useState(initialTable?.notes ?? '')
  const [reflectionNotes, setReflectionNotes] = useState(initialTable?.reflectionNotes ?? '')
  const [archivedEntryId, setArchivedEntryId] = useState<string | null>(initialTable?.archivedEntryId ?? null)

  // Guided Craft a Working wizard toggle (auto-open for New Witch on blank table)
  const [guidedOpen, setGuidedOpen] = useState(!initialTable && experienceMode === 'new_witch')
  const [guidedStep, setGuidedStep] = useState<1 | 2 | 3>(1)

  // Correspondences & Compendium search
  const [byZone, setByZone] = useState<Record<WorkingZoneId, CompendiumPickerItem[]> | null>(initialByZone)
  const [loadingCorr, setLoadingCorr] = useState(false)
  const [activeZone, setActiveZone] = useState<WorkingZoneId>('herbs')
  const [searchQ, setSearchQ] = useState('')
  const [searchResults, setSearchResults] = useState<CompendiumPickerItem[]>([])
  const [searching, setSearching] = useState(false)

  // Custom item composer
  const [customName, setCustomName] = useState('')
  const [customZone, setCustomZone] = useState<WorkingZoneId>('tools')
  const [customNote, setCustomNote] = useState('')
  const [customColorHex, setCustomColorHex] = useState('#d4a64a')

  // New step input
  const [newStepText, setNewStepText] = useState('')

  // Save / toast feedback
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [toast, setToast] = useState<string | null>(null)
  const [newProjectTitle, setNewProjectTitle] = useState('')
  const [showNewProj, setShowNewProj] = useState(false)
  const [showLogBos, setShowLogBos] = useState(false)
  const [performedDate, setPerformedDate] = useState(() => new Date().toISOString().slice(0, 10))

  const supplies = useWorkingSupplies({ items: items.map(item => ({ name: item.name, keeperId: item.keeperId })) })
  const dirtyRef = useRef(false)
  const autosaveTimer = useRef<number | null>(null)

  const flash = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(prev => (prev === msg ? null : prev)), 4000)
  }, [])

  // Fetch intention correspondences whenever intentionKey changes
  useEffect(() => {
    if (!intentionKey) {
      setByZone(null)
      return
    }
    let cancelled = false
    setLoadingCorr(true)
    fetch('/api/community/sanctuary/compendium?intention=' + encodeURIComponent(intentionKey))
      .then(r => r.json())
      .then(d => {
        if (!cancelled && d.ok && d.byZone) {
          setByZone(d.byZone)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingCorr(false)
      })
    return () => {
      cancelled = true
    }
  }, [intentionKey])

  // Debounced Compendium search
  useEffect(() => {
    const q = searchQ.trim()
    if (!q) {
      setSearchResults([])
      return
    }
    const t = window.setTimeout(() => {
      setSearching(true)
      fetch('/api/community/sanctuary/compendium?q=' + encodeURIComponent(q) + '&limit=20')
        .then(r => r.json())
        .then(d => {
          if (d.ok && Array.isArray(d.items)) setSearchResults(d.items)
        })
        .catch(() => {})
        .finally(() => setSearching(false))
    }, 220)
    return () => window.clearTimeout(t)
  }, [searchQ])

  const persistTable = useCallback(
    async (override?: Partial<{ status: WorkingTableRecord['status']; isTemplate: boolean; projectId: string | null }>) => {
      setSaveState('saving')
      const payload = {
        title: title.trim() || 'Untitled Working Table',
        projectId: override?.projectId !== undefined ? override.projectId : projectId,
        intentionKey,
        customIntention: customIntention.trim() || null,
        workingFormat,
        status: override?.status ?? status,
        layout: { v: 1 as const, zones_hidden: [], items },
        notes,
        steps,
        spokenWords: spokenWords.trim() || null,
        timingNote: timingNote.trim() || null,
        isTemplate: override?.isTemplate !== undefined ? override.isTemplate : isTemplate,
        reflectionNotes: reflectionNotes.trim() || null,
      }
      try {
        const res = tableId
          ? await fetch('/api/community/sanctuary/working-tables/' + encodeURIComponent(tableId), {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            })
          : await fetch('/api/community/sanctuary/working-tables', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            })
        const data = await res.json()
        if (!res.ok || !data.ok) {
          setSaveState('error')
          flash(data.message || 'Could not save Working Table.')
          return null
        }
        const saved: WorkingTableRecord = data.table
        setTableId(saved.id)
        setStatus(saved.status)
        setIsTemplate(saved.isTemplate)
        setSaveState('saved')
        dirtyRef.current = false
        setTables(prev => {
          const rest = prev.filter(t => t.id !== saved.id)
          return [saved, ...rest]
        })
        return saved
      } catch {
        setSaveState('error')
        return null
      }
    },
    [
      title,
      projectId,
      intentionKey,
      customIntention,
      workingFormat,
      status,
      items,
      notes,
      steps,
      spokenWords,
      timingNote,
      isTemplate,
      reflectionNotes,
      tableId,
      flash,
    ]
  )

  const scheduleAutosave = useCallback(() => {
    dirtyRef.current = true
    if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current)
    autosaveTimer.current = window.setTimeout(() => {
      if (dirtyRef.current) void persistTable()
    }, 1500)
  }, [persistTable])

  useEffect(() => {
    return () => {
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current)
    }
  }, [])

  const addCompendiumItem = (pick: CompendiumPickerItem) => {
    if (items.some(i => i.keeperId && i.keeperId === pick.keeperId)) {
      flash(`${pick.name} is already on your Working Table.`)
      return
    }
    const nextItem: WorkingTableItem = {
      id: uid('it'),
      zone: pick.zone,
      kind: 'compendium',
      keeperId: pick.keeperId,
      name: pick.name,
      category: pick.category,
      evidence: pick.evidence,
      toxic: pick.toxic,
      warning: pick.warning,
      culturalCareNotice: pick.culturalCareNotice,
      href: pick.href,
    }
    setItems(prev => [...prev, nextItem])
    playMicro(pick.zone === 'crystals' ? 'chime' : 'parchment')
    scheduleAutosave()
  }

  const addCustomItem = (e: React.FormEvent) => {
    e.preventDefault()
    const nm = customName.trim()
    if (!nm) return
    const nextItem: WorkingTableItem = {
      id: uid('custom'),
      zone: customZone,
      kind: 'custom',
      name: nm,
      note: customNote.trim() || undefined,
      colorHex: customZone === 'candles' ? customColorHex : undefined,
    }
    setItems(prev => [...prev, nextItem])
    setCustomName('')
    setCustomNote('')
    playMicro(customZone === 'candles' ? 'match' : 'parchment')
    scheduleAutosave()
  }

  const removeItem = (id: string) => {
    setItems(prev => prev.filter(i => i.id !== id))
    playMicro('parchment')
    scheduleAutosave()
  }

  const moveItem = (idx: number, dir: -1 | 1) => {
    setItems(prev => {
      const target = idx + dir
      if (target < 0 || target >= prev.length) return prev
      const copy = [...prev]
      const [moved] = copy.splice(idx, 1)
      copy.splice(target, 0, moved)
      return copy
    })
    scheduleAutosave()
  }

  const handleFormatChange = (fmt: WorkingFormat) => {
    setWorkingFormat(fmt)
    if (steps.length === 0) {
      const meta = getWorkingFormatMeta(fmt)
      setSteps(meta.starterSteps.map((text, idx) => ({ id: uid('s' + idx), text, done: false })))
    }
    scheduleAutosave()
  }

  const handleCreateProjectAndAttach = async () => {
    const pTitle = newProjectTitle.trim() || title.trim() || 'Working Table Project'
    const res = await fetch('/api/community/sanctuary/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: pTitle, kind: 'project', status: 'in_progress' }),
    })
    const data = await res.json()
    if (!res.ok || !data.ok) {
      flash(data.message || 'Could not create project.')
      return
    }
    const created: SanctuaryProjectRecord = data.project
    setProjects(prev => [created, ...prev])
    setProjectId(created.id)
    setShowNewProj(false)
    setNewProjectTitle('')

    const saved = await persistTable({ projectId: created.id, status: 'saved' })
    if (saved) {
      await fetch(`/api/community/sanctuary/projects/${encodeURIComponent(created.id)}/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemKind: 'working_table',
          workingTableId: saved.id,
          label: saved.title,
        }),
      }).catch(() => {})
      flash(`Saved to new Sanctuary Project "${created.title}".`)
    }
  }

  const handleSaveToProject = async () => {
    const saved = await persistTable({ status: 'saved' })
    if (!saved) return
    if (projectId) {
      await fetch(`/api/community/sanctuary/projects/${encodeURIComponent(projectId)}/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemKind: 'working_table',
          workingTableId: saved.id,
          label: saved.title,
        }),
      }).catch(() => {})
      const pName = projects.find(p => p.id === projectId)?.title ?? 'Project'
      flash(`Saved & linked to "${pName}".`)
    } else {
      flash('Working Table saved to your Sanctuary.')
    }
    playMicro('parchment')
  }

  const handleSaveAsTemplate = async () => {
    const saved = await persistTable({ isTemplate: true, status: 'saved' })
    if (saved) {
      flash('Saved as a reusable template in your Sanctuary.')
      playMicro('chime')
    }
  }

  const handleLogToBos = async (mode: 'log_completed' | 'archive') => {
    const saved = await persistTable({ status: mode === 'log_completed' && !isTemplate ? 'completed' : status })
    if (!saved) return
    const res = await fetch(`/api/community/sanctuary/working-tables/${encodeURIComponent(saved.id)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_to_bos',
        mode,
        performedAt: mode === 'log_completed' ? new Date(performedDate + 'T12:00:00Z').toISOString() : undefined,
        reflectionNotes: reflectionNotes.trim() || undefined,
      }),
    })
    const data = await res.json()
    if (!res.ok || !data.ok) {
      flash(data.message || 'Could not save to Book of Shadows.')
      return
    }
    setArchivedEntryId(data.bosEntryId)
    setStatus(data.table.status)
    setShowLogBos(false)
    playMicro(workingFormat === 'candle_working' ? 'match' : 'parchment')
    flash(
      mode === 'log_completed'
        ? `Logged completed working to your ${bosTitle}!`
        : `We saved a copy of your Working Table to your ${bosTitle}.`
    )
  }

  const handleDuplicate = async () => {
    const saved = await persistTable()
    if (!saved) return
    const res = await fetch(`/api/community/sanctuary/working-tables/${encodeURIComponent(saved.id)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'duplicate', fromTemplate: saved.isTemplate }),
    })
    const data = await res.json()
    if (res.ok && data.ok) {
      window.location.href = '/community/sanctuary/working-table/' + encodeURIComponent(data.table.id)
    }
  }

  const handleDelete = async () => {
    if (!tableId) return
    if (!window.confirm('Delete this Working Table? Any Book of Shadows entries you already logged will stay untouched.')) {
      return
    }
    const res = await fetch('/api/community/sanctuary/working-tables/' + encodeURIComponent(tableId), {
      method: 'DELETE',
    })
    if (res.ok) {
      window.location.href = '/community/sanctuary/working-table'
    }
  }

  const safetyBadges = useMemo(
    () => computeWorkingSafetyBadges(workingFormat, items, intentionKey),
    [workingFormat, items, intentionKey]
  )
  const formatMeta = getWorkingFormatMeta(workingFormat)
  const clothStyle = CLOTH_BG[altarAccent] ?? CLOTH_BG.purple_gold

  const suggestionsForActiveZone = byZone?.[activeZone] ?? []

  return (
    <div style={{ maxWidth: 1120, margin: '0 auto', padding: '16px 14px 48px' }}>
      {/* Top breadcrumb & quick switcher */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <a href="/community/sanctuary" style={{ fontSize: 13, color: 'var(--muted)', textDecoration: 'none' }}>
            ← Back to Sanctuary
          </a>
          <span style={{ color: 'var(--line)' }}>·</span>
          <a href="/community/sanctuary/projects" style={{ fontSize: 13, color: 'var(--accent)', textDecoration: 'none' }}>
            🗂 Projects &amp; Research Storage
          </a>
          <span style={{ color: 'var(--line)' }}>·</span>
          <a href="/community/intentions" style={{ fontSize: 13, color: 'var(--muted)', textDecoration: 'none' }}>
            Intentions Index
          </a>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
            {saveState === 'saving'
              ? 'Saving…'
              : saveState === 'saved'
                ? '✓ Saved'
                : saveState === 'error'
                  ? 'Save error'
                  : tableId
                    ? 'Ready'
                    : 'Draft (unsaved)'}
          </span>
          <button
            type="button"
            onClick={() => setGuidedOpen(v => !v)}
            style={{
              padding: '6px 12px',
              borderRadius: 999,
              border: guidedOpen ? '1px solid var(--accent)' : '1px solid var(--line)',
              background: guidedOpen ? 'rgba(212, 164, 150,0.16)' : 'transparent',
              color: guidedOpen ? 'var(--accent)' : 'var(--fg)',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            ✨ {guidedOpen ? 'Hide Guide' : 'Craft a Working Guide'}
          </button>
          <a
            href="/community/sanctuary/working-table?new=1"
            style={{
              padding: '6px 12px',
              borderRadius: 999,
              border: '1px solid var(--line)',
              color: 'var(--fg)',
              fontSize: 12,
              textDecoration: 'none',
            }}
          >
            + New Table
          </a>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          style={{
            marginBottom: 14,
            padding: '10px 14px',
            borderRadius: 'var(--radius)',
            border: '1px solid var(--accent)',
            background: 'rgba(212, 164, 150, 0.14)',
            color: 'var(--fg)',
            fontSize: 13,
          }}
        >
          {toast}
        </div>
      )}

      {/* Title & Metadata Header */}
      <div
        style={{
          padding: 18,
          borderRadius: 'var(--radius)',
          border: '1px solid var(--line)',
          background: clothStyle,
          marginBottom: 16,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ flex: '1 1 320px' }}>
            <label htmlFor="wt-title" style={{ display: 'block', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)', marginBottom: 4 }}>
              Working Table · Craft a Working
            </label>
            <input
              id="wt-title"
              value={title}
              onChange={e => {
                setTitle(e.target.value)
                scheduleAutosave()
              }}
              placeholder="Name your ritual, blessing, spell, or study..."
              style={{
                width: '100%',
                fontSize: 22,
                fontWeight: 600,
                padding: '6px 10px',
                borderRadius: 8,
                border: '1px solid var(--line)',
                background: 'var(--surface)',
                color: 'var(--fg)',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <label htmlFor="wt-format-top" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--muted)' }}>
              Working
              <select
                id="wt-format-top"
                value={workingFormat}
                onChange={e => handleFormatChange(e.target.value as WorkingFormat)}
                aria-label="Choose your working"
                style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--accent)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 13, maxWidth: '100%' }}
              >
                {WORKING_FORMATS.map(f => (
                  <option key={f.id} value={f.id}>
                    {f.icon} {f.name}
                  </option>
                ))}
              </select>
            </label>
            {isTemplate && (
              <span style={{ fontSize: 12, padding: '4px 10px', borderRadius: 999, border: '1px solid var(--accent)', color: 'var(--accent)' }}>
                Reusable Template
              </span>
            )}
            <span style={{ fontSize: 12, padding: '4px 10px', borderRadius: 999, border: '1px solid var(--line)', color: 'var(--muted)' }}>
              Status: {status}
            </span>
          </div>
        </div>

        {/* Intention, Format, Timing, Project row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, marginTop: 14 }}>
          <div>
            <label htmlFor="wt-intention" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
              Intention (18 Compendium Intentions)
            </label>
            <select
              id="wt-intention"
              value={intentionKey ?? ''}
              onChange={e => {
                setIntentionKey(e.target.value || null)
                scheduleAutosave()
              }}
              style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 13 }}
            >
              <option value="">Blank / Custom intention</option>
              {intentions.map(i => (
                <option key={i.key} value={i.key}>
                  {i.label} ({i.total} links)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="wt-format" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
              Working Format
            </label>
            <select
              id="wt-format"
              value={workingFormat}
              onChange={e => handleFormatChange(e.target.value as WorkingFormat)}
              style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 13 }}
            >
              {WORKING_FORMATS.map(f => (
                <option key={f.id} value={f.id}>
                  {f.icon} {f.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="wt-timing" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
              Timing &amp; Sky ({sky.moon.glyph} {sky.moon.phase})
            </label>
            <input
              id="wt-timing"
              value={timingNote}
              onChange={e => {
                setTimingNote(e.target.value)
                scheduleAutosave()
              }}
              placeholder="Moon phase, day, or season..."
              style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 13 }}
            />
          </div>

          <div>
            <label htmlFor="wt-project" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
              Sanctuary Project
            </label>
            <div style={{ display: 'flex', gap: 6 }}>
              <select
                id="wt-project"
                value={projectId ?? ''}
                onChange={e => {
                  setProjectId(e.target.value || null)
                  scheduleAutosave()
                }}
                style={{ flex: 1, padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 13 }}
              >
                <option value="">Standalone table</option>
                {projects
                  .filter(p => p.kind !== 'folder' && !p.archived)
                  .map(p => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                onClick={() => setShowNewProj(v => !v)}
                title="Create new project from this table"
                style={{ padding: '0 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)', cursor: 'pointer' }}
              >
                +
              </button>
            </div>
          </div>
        </div>

        {!intentionKey && (
          <div style={{ marginTop: 10 }}>
            <input
              value={customIntention}
              onChange={e => {
                setCustomIntention(e.target.value)
                scheduleAutosave()
              }}
              placeholder="Optional custom intention (e.g., Courage for a new chapter, Kitchen hearth blessing)..."
              style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 13 }}
            />
          </div>
        )}

        {showNewProj && (
          <div style={{ marginTop: 10, padding: 10, borderRadius: 8, border: '1px solid var(--accent)', background: 'var(--surface)', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <input
              value={newProjectTitle}
              onChange={e => setNewProjectTitle(e.target.value)}
              placeholder="New project title..."
              style={{ flex: '1 1 220px', padding: '6px 10px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
            />
            <button
              type="button"
              onClick={() => void handleCreateProjectAndAttach()}
              style={{ padding: '6px 12px', borderRadius: 6, border: 'none', background: 'var(--btn-bg)', color: 'var(--btn-fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
            >
              Create &amp; Attach
            </button>
          </div>
        )}
      </div>

      {/* Live Safety Strip */}
      {safetyBadges.length > 0 && (
        <div
          aria-label="Live safety notices"
          style={{
            marginBottom: 16,
            padding: '12px 14px',
            borderRadius: 'var(--radius)',
            border: safetyBadges.some(b => b.severity === 'danger')
              ? '1px solid #d9534f'
              : '1px solid rgba(212, 164, 150, 0.5)',
            background: safetyBadges.some(b => b.severity === 'danger')
              ? 'rgba(217, 83, 79, 0.12)'
              : 'rgba(212, 164, 150, 0.08)',
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6, color: 'var(--fg)' }}>
            Live Safety &amp; Care Strip ({safetyBadges.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {safetyBadges.map(b => (
              <div key={b.id} style={{ fontSize: 12.5, lineHeight: 1.45, color: 'var(--fg)' }}>
                <strong
                  style={{
                    color:
                      b.severity === 'danger'
                        ? '#ff7b7b'
                        : b.severity === 'warn'
                          ? 'var(--accent)'
                          : 'var(--fg)',
                  }}
                >
                  {b.severity === 'danger' ? '⚠ ' : b.severity === 'warn' ? '🕯 ' : 'ℹ '}
                  {b.label}:
                </strong>{' '}
                <span style={{ color: 'var(--muted)' }}>{b.detail}</span>
                {b.href && (
                  <>
                    {' '}
                    <a href={b.href} style={{ color: 'var(--accent)', fontSize: 12 }}>
                      Read Compendium guidance →
                    </a>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Guided Craft a Working Wizard (optional, collapsible) */}
      {guidedOpen && (
        <div
          style={{
            marginBottom: 18,
            padding: 16,
            borderRadius: 'var(--radius)',
            border: '1px solid var(--accent)',
            background: 'var(--surface)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong style={{ fontSize: 15, color: 'var(--accent)' }}>
              ✨ Craft a Working — Guided Flow (Step {guidedStep} of 3)
            </strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {([1, 2, 3] as const).map(n => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setGuidedStep(n)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    border: guidedStep === n ? '1px solid var(--accent)' : '1px solid var(--line)',
                    background: guidedStep === n ? 'rgba(212, 164, 150,0.18)' : 'transparent',
                    color: guidedStep === n ? 'var(--accent)' : 'var(--muted)',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  {n}. {n === 1 ? 'Intention & Format' : n === 2 ? 'Correspondences' : 'Words & Save'}
                </button>
              ))}
            </div>
          </div>

          {guidedStep === 1 && (
            <div>
              <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 0 }}>
                How to use the Working Table:
                1. Pick your working from the Working dropdown.
                2. Add and arrange items. You can place as many items as you like.
                3. Work through the steps, then save.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                {intentions.map(i => {
                  const active = intentionKey === i.key
                  return (
                    <button
                      key={i.key}
                      type="button"
                      onClick={() => {
                        setIntentionKey(i.key)
                        if (title === 'Untitled Working Table') setTitle(`${i.label} Working`)
                        scheduleAutosave()
                      }}
                      style={{
                        padding: '6px 11px',
                        borderRadius: 999,
                        border: active ? '1px solid var(--accent)' : '1px solid var(--line)',
                        background: active ? 'rgba(212, 164, 150,0.18)' : 'transparent',
                        color: active ? 'var(--accent)' : 'var(--fg)',
                        fontSize: 12.5,
                        cursor: 'pointer',
                      }}
                    >
                      {i.label}
                    </button>
                  )
                })}
              </div>
              <button
                type="button"
                onClick={() => setGuidedStep(2)}
                style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: 'var(--btn-bg)', color: 'var(--btn-fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
              >
                Next: Explore Compendium Correspondences →
              </button>
            </div>
          )}

          {guidedStep === 2 && (
            <div>
              <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 0 }}>
                Browse the suggested Compendium entries below by zone, or search all 1,550 entries. Tap <strong>+ Place</strong> on each item you want. Every tap adds another item, so one table can hold many. Toxic plants and cultural-care notices appear automatically.
              </p>
              <button
                type="button"
                onClick={() => setGuidedStep(3)}
                style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: 'var(--btn-bg)', color: 'var(--btn-fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
              >
                Next: Steps, Spoken Words &amp; Save →
              </button>
            </div>
          )}

          {guidedStep === 3 && (
            <div>
              <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 0 }}>
                Add your steps, spoken words, or reflection notes below. When ready, save to a Sanctuary Project, save as a reusable template, or log the completed working directly to your <strong>{bosTitle}</strong>.
              </p>
              <button
                type="button"
                onClick={() => setGuidedOpen(false)}
                style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid var(--accent)', background: 'transparent', color: 'var(--accent)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
              >
                Finish Guide &amp; Focus on Table
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main 2-column layout: Left = Working Table Surface & Steps, Right = Correspondences & Compendium Picker */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 18, alignItems: 'start' }}>
        {/* LEFT COLUMN: Active Working Surface + Steps + Words + Notes + Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Tactile Table Surface */}
          <section
            aria-label="Working Table Surface"
            style={{
              padding: 16,
              borderRadius: 'var(--radius)',
              border: '1px solid var(--line)',
              background: clothStyle,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h2 style={{ margin: 0, fontSize: 16 }}>
                On the Table ({items.length})
              </h2>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>{formatMeta.emphasis}</span>
            </div>

            {items.length === 0 ? (
              <div style={{ padding: 20, borderRadius: 10, border: '1px dashed var(--line)', textAlign: 'center', color: 'var(--muted)', fontSize: 13 }}>
                Your working cloth is clear. Choose an intention or search The Purple Door Compendium in the picker panel (beside the table on a wide screen, below it on a phone) to place herbs, crystals, candles, tools, or your own personal objects here. Add as many items as you like.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {items.map((item, idx) => {
                  const zoneMeta = WORKING_ZONES.find(z => z.id === item.zone)
                  return (
                    <div
                      key={item.id}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        border: item.toxic ? '1px solid #d9534f' : '1px solid var(--line)',
                        background: 'var(--surface)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 10,
                        alignItems: 'flex-start',
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                          {item.colorHex && (
                            <span
                              aria-hidden="true"
                              style={{
                                width: 14,
                                height: 14,
                                borderRadius: '50%',
                                background: item.colorHex,
                                border: '1px solid var(--line)',
                                display: 'inline-block',
                              }}
                            />
                          )}
                          <strong style={{ fontSize: 14 }}>{item.name}</strong>
                          {supplies?.items[idx]?.label === item.name && supplies.items[idx].shopHref ? (
                            <a className="btv-supply-link" href={supplies.items[idx].shopHref!} aria-label={item.name + ' — in our shop'}>in our shop</a>
                          ) : null}
                          <span style={{ fontSize: 11, color: 'var(--muted)', padding: '1px 7px', borderRadius: 999, border: '1px solid var(--line)' }}>
                            {zoneMeta?.icon} {zoneMeta?.label ?? item.zone}
                          </span>
                          {item.toxic && (
                            <span style={{ fontSize: 11, color: '#ff8a8a', padding: '1px 7px', borderRadius: 999, border: '1px solid #d9534f' }}>
                              ⚠ Toxic · do not ingest
                            </span>
                          )}
                          {item.culturalCareNotice && (
                            <span style={{ fontSize: 11, color: 'var(--accent)', padding: '1px 7px', borderRadius: 999, border: '1px solid var(--accent)' }}>
                              Cultural care
                            </span>
                          )}
                        </div>
                        {item.evidence && (
                          <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>{item.evidence}</div>
                        )}
                        {item.note && (
                          <div style={{ fontSize: 12, color: 'var(--fg)', marginTop: 3 }}>{item.note}</div>
                        )}
                        {item.href && (
                          <a href={item.href} style={{ fontSize: 12, color: 'var(--accent)', textDecoration: 'none', display: 'inline-block', marginTop: 4 }}>
                            Open Compendium entry →
                          </a>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, -1)}
                          disabled={idx === 0}
                          aria-label={`Move ${item.name} up`}
                          style={{ padding: '4px 7px', borderRadius: 6, border: '1px solid var(--line)', background: 'transparent', color: 'var(--fg)', fontSize: 12, cursor: idx === 0 ? 'not-allowed' : 'pointer', opacity: idx === 0 ? 0.4 : 1 }}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, 1)}
                          disabled={idx === items.length - 1}
                          aria-label={`Move ${item.name} down`}
                          style={{ padding: '4px 7px', borderRadius: 6, border: '1px solid var(--line)', background: 'transparent', color: 'var(--fg)', fontSize: 12, cursor: idx === items.length - 1 ? 'not-allowed' : 'pointer', opacity: idx === items.length - 1 ? 0.4 : 1 }}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${item.name}`}
                          style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--line)', background: 'transparent', color: 'var(--muted)', fontSize: 12, cursor: 'pointer' }}
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
            {supplies?.gatherHref ? (
              <a className="btv-supply-gather" href={supplies.gatherHref}>Gather these from Beyond the Veil</a>
            ) : null}
          </section>

          {/* Steps Checklist */}
          <section style={{ padding: 16, borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--surface)' }}>
            <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>Steps &amp; Ritual Checklist</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
              {steps.map(s => (
                <label key={s.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={s.done}
                    onChange={() => {
                      setSteps(prev => prev.map(x => (x.id === s.id ? { ...x, done: !x.done } : x)))
                      scheduleAutosave()
                    }}
                    style={{ marginTop: 3 }}
                  />
                  <span style={{ flex: 1, textDecoration: s.done ? 'line-through' : 'none', color: s.done ? 'var(--muted)' : 'var(--fg)' }}>
                    {s.text}
                  </span>
                  <button
                    type="button"
                    onClick={e => {
                      e.preventDefault()
                      setSteps(prev => prev.filter(x => x.id !== s.id))
                      scheduleAutosave()
                    }}
                    aria-label="Remove step"
                    style={{ border: 'none', background: 'transparent', color: 'var(--muted)', cursor: 'pointer', fontSize: 12 }}
                  >
                    ✕
                  </button>
                </label>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                value={newStepText}
                onChange={e => setNewStepText(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && newStepText.trim()) {
                    e.preventDefault()
                    setSteps(prev => [...prev, { id: uid('st'), text: newStepText.trim(), done: false }])
                    setNewStepText('')
                    scheduleAutosave()
                  }
                }}
                placeholder="Add a step..."
                style={{ flex: 1, padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
              />
              <button
                type="button"
                onClick={() => {
                  if (!newStepText.trim()) return
                  setSteps(prev => [...prev, { id: uid('st'), text: newStepText.trim(), done: false }])
                  setNewStepText('')
                  scheduleAutosave()
                }}
                style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid var(--line)', background: 'transparent', color: 'var(--fg)', fontSize: 13, cursor: 'pointer' }}
              >
                + Step
              </button>
            </div>
          </section>

          {/* Spoken Words, Notes & Later Reflection */}
          <section style={{ padding: 16, borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--surface)', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label htmlFor="wt-spoken" style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Spoken Words, Incantation, or Affirmation
              </label>
              <textarea
                id="wt-spoken"
                rows={3}
                value={spokenWords}
                onChange={e => {
                  setSpokenWords(e.target.value)
                  scheduleAutosave()
                }}
                placeholder="Write the blessing, charm, prayer, or affirmation you will speak..."
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
              />
            </div>

            <div>
              <label htmlFor="wt-notes" style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Working Notes &amp; Offerings
              </label>
              <textarea
                id="wt-notes"
                rows={4}
                value={notes}
                onChange={e => {
                  setNotes(e.target.value)
                  scheduleAutosave()
                }}
                placeholder="Elemental notes, altar placement, offerings, substitutions..."
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
              />
            </div>

            <div>
              <label htmlFor="wt-reflection" style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                Later Reflection (&ldquo;How did it feel? What shifted?&rdquo;)
              </label>
              <textarea
                id="wt-reflection"
                rows={3}
                value={reflectionNotes}
                onChange={e => {
                  setReflectionNotes(e.target.value)
                  scheduleAutosave()
                }}
                placeholder="Come back days or weeks later to record dreams, signs, or shifts..."
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
              />
            </div>
          </section>

          {/* Actions Bar */}
          <section style={{ padding: 16, borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--surface)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                onClick={() => void handleSaveToProject()}
                style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: 'var(--btn-bg)', color: 'var(--btn-fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
              >
                Save to Sanctuary
              </button>
              <button
                type="button"
                onClick={() => void handleSaveAsTemplate()}
                style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--line)', background: 'transparent', color: 'var(--fg)', fontSize: 13, cursor: 'pointer' }}
              >
                Save as Template
              </button>
              <button
                type="button"
                onClick={() => setShowLogBos(v => !v)}
                style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--accent)', background: 'rgba(212, 164, 150,0.12)', color: 'var(--accent)', fontSize: 13, cursor: 'pointer' }}
              >
                ❖ Save / Log to {bosTitle}
              </button>
              {tableId && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleDuplicate()}
                    style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--line)', background: 'transparent', color: 'var(--muted)', fontSize: 13, cursor: 'pointer' }}
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--line)', background: 'transparent', color: '#e58a8a', fontSize: 13, cursor: 'pointer' }}
                  >
                    Delete
                  </button>
                </>
              )}
            </div>

            {showLogBos && (
              <div style={{ marginTop: 12, padding: 12, borderRadius: 8, border: '1px solid var(--accent)', background: 'var(--bg)' }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
                  Record this working in your {bosTitle}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 10 }}>
                  <label htmlFor="wt-perf-date" style={{ fontSize: 12, color: 'var(--muted)' }}>
                    Performed date:
                  </label>
                  <input
                    id="wt-perf-date"
                    type="date"
                    value={performedDate}
                    onChange={e => setPerformedDate(e.target.value)}
                    style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 13 }}
                  />
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => void handleLogToBos('log_completed')}
                    style={{ padding: '7px 12px', borderRadius: 8, border: 'none', background: 'var(--btn-bg)', color: 'var(--btn-fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
                  >
                    Log Completed Working to {bosTitle}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLogToBos('archive')}
                    style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid var(--line)', background: 'transparent', color: 'var(--fg)', fontSize: 13, cursor: 'pointer' }}
                  >
                    Save a Copy to {bosTitle}
                  </button>
                </div>
              </div>
            )}

            {archivedEntryId && (
              <div style={{ marginTop: 10, fontSize: 12.5, color: 'var(--muted)' }}>
                ✓ Linked in your {bosTitle}.{' '}
                <a href="/community/book-of-shadows" style={{ color: 'var(--accent)' }}>
                  Open {bosTitle} →
                </a>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: Compendium Correspondences + Search all 1,550 entries + Custom Item + Saved Tables */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Suggested Compendium Correspondences by Intention */}
          <section style={{ padding: 16, borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--surface)' }}>
            <h2 style={{ margin: '0 0 6px', fontSize: 16 }}>
              Compendium Correspondences
            </h2>
            <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--muted)' }}>
              {intentionKey
                ? `Showing entries from The Purple Door Compendium matched to "${intentions.find(i => i.key === intentionKey)?.label ?? intentionKey}". You decide what belongs on your table.`
                : 'Select an intention above to see suggested Compendium correspondences by zone, or search all 1,550 Compendium entries below.'}
            </p>

            {/* Zone Tabs */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 12 }}>
              {WORKING_ZONES.map(z => {
                const count = byZone?.[z.id]?.length ?? 0
                const active = activeZone === z.id
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setActiveZone(z.id)}
                    style={{
                      padding: '5px 9px',
                      borderRadius: 999,
                      border: active ? '1px solid var(--accent)' : '1px solid var(--line)',
                      background: active ? 'rgba(212, 164, 150,0.16)' : 'transparent',
                      color: active ? 'var(--accent)' : 'var(--fg)',
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    {z.icon} {z.label.split(':')[0]}
                    {intentionKey ? ` (${count})` : ''}
                  </button>
                )
              })}
            </div>

            {loadingCorr ? (
              <div style={{ fontSize: 13, color: 'var(--muted)', padding: 12 }}>Loading correspondences…</div>
            ) : intentionKey ? (
              suggestionsForActiveZone.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--muted)', padding: 10 }}>
                  We didn’t find anything in this category for your intention. Try another category or search the whole Compendium.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 340, overflowY: 'auto', paddingRight: 4 }}>
                  {suggestionsForActiveZone.slice(0, 18).map(s => (
                    <div
                      key={s.keeperId}
                      style={{
                        padding: '9px 10px',
                        borderRadius: 8,
                        border: s.toxic ? '1px solid rgba(217,83,79,0.65)' : '1px solid var(--line)',
                        background: 'var(--bg)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                          {s.name}{' '}
                          {s.toxic && <span style={{ fontSize: 11, color: '#ff8a8a' }}>⚠ Toxic</span>}
                          {s.culturalCareNotice && <span style={{ fontSize: 11, color: 'var(--accent)' }}>· Cultural care</span>}
                        </div>
                        {s.evidence && <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{s.evidence}</div>}
                      </div>
                      <button
                        type="button"
                        onClick={() => addCompendiumItem(s)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 7,
                          border: '1px solid var(--accent)',
                          background: 'rgba(212, 164, 150,0.12)',
                          color: 'var(--accent)',
                          fontSize: 12,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        + Place
                      </button>
                    </div>
                  ))}
                </div>
              )
            ) : null}

            {/* Search all 1,550 Compendium entries */}
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
              <label htmlFor="wt-comp-search" style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 5 }}>
                Search All 1,550 Compendium Entries
              </label>
              <input
                id="wt-comp-search"
                value={searchQ}
                onChange={e => setSearchQ(e.target.value)}
                placeholder="Search herbs, crystals, deities, tools (e.g. Boline, Rosemary, Amethyst)..."
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
              />
              {searching && <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6 }}>Searching Compendium…</div>}
              {searchResults.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8, maxHeight: 240, overflowY: 'auto' }}>
                  {searchResults.map(r => (
                    <div
                      key={r.keeperId}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        border: r.toxic ? '1px solid rgba(217,83,79,0.65)' : '1px solid var(--line)',
                        background: 'var(--bg)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>
                          {r.name}{' '}
                          <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--muted)' }}>({r.type})</span>
                          {r.toxic && <span style={{ fontSize: 11, color: '#ff8a8a' }}> ⚠ Toxic</span>}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{r.summary.slice(0, 100)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => addCompendiumItem(r)}
                        style={{ padding: '4px 10px', borderRadius: 7, border: '1px solid var(--accent)', background: 'transparent', color: 'var(--accent)', fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap' }}
                      >
                        + Place
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Add Personal / Custom Object or Candle */}
          <section style={{ padding: 16, borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--surface)' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 15 }}>Add Your Own Object or Candle</h3>
            <form onSubmit={addCustomItem} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, minWidth: 0 }}>
                <input
                  value={customName}
                  onChange={e => setCustomName(e.target.value)}
                  placeholder="e.g., Grandma's blue bowl, Gold beeswax taper..."
                  style={{ flex: '1 1 160px', minWidth: 0, maxWidth: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
                />
                <select
                  value={customZone}
                  onChange={e => setCustomZone(e.target.value as WorkingZoneId)}
                  style={{ flex: '0 1 auto', minWidth: 0, maxWidth: '100%', padding: '7px 8px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12.5 }}
                >
                  {WORKING_ZONES.map(z => (
                    <option key={z.id} value={z.id}>
                      {z.icon} {z.label.split(':')[0]}
                    </option>
                  ))}
                </select>
              </div>

              {customZone === 'candles' && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>Candle swatch:</span>
                  {CANDLE_SWATCHES.map(sw => (
                    <button
                      key={sw.hex}
                      type="button"
                      title={sw.name}
                      onClick={() => {
                        setCustomColorHex(sw.hex)
                        if (!customName.trim()) setCustomName(`${sw.name} Candle`)
                      }}
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: '50%',
                        background: sw.hex,
                        border: customColorHex === sw.hex ? '2px solid var(--accent)' : '1px solid var(--line)',
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  value={customNote}
                  onChange={e => setCustomNote(e.target.value)}
                  placeholder="Optional note or offering detail..."
                  style={{ flex: 1, padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
                />
                <button
                  type="submit"
                  style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid var(--accent)', background: 'rgba(212, 164, 150,0.14)', color: 'var(--accent)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                >
                  + Add
                </button>
              </div>
            </form>
          </section>

          {/* Saved Working Tables & Templates */}
          <section style={{ padding: 16, borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--surface)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h3 style={{ margin: 0, fontSize: 15 }}>Your Saved Tables &amp; Templates ({tables.length})</h3>
              <a href="/community/sanctuary/projects" style={{ fontSize: 12, color: 'var(--accent)', textDecoration: 'none' }}>
                All Storage →
              </a>
            </div>
            {tables.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>You haven’t saved any Working Tables yet. Your saved tables will appear here.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto' }}>
                {tables.slice(0, 12).map(t => (
                  <a
                    key={t.id}
                    href={'/community/sanctuary/working-table/' + encodeURIComponent(t.id)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: t.id === tableId ? '1px solid var(--accent)' : '1px solid var(--line)',
                      background: t.id === tableId ? 'rgba(212, 164, 150,0.12)' : 'var(--bg)',
                      textDecoration: 'none',
                      color: 'var(--fg)',
                      fontSize: 13,
                    }}
                  >
                    <span>
                      <strong>{t.title}</strong>
                      <span style={{ display: 'block', fontSize: 11.5, color: 'var(--muted)' }}>
                        {getWorkingFormatMeta(t.workingFormat).name} · {t.layout.items.length} item{t.layout.items.length === 1 ? '' : 's'}
                        {t.isTemplate ? ' · Template' : ` · ${t.status}`}
                      </span>
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--accent)' }}>Open →</span>
                  </a>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
