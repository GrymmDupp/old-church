'use client'

import BosEntryBody from '@/components/community/BosEntryBody'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useAtmosphere } from '@/components/community/atmosphere/AtmosphereProvider'
import type { StorageStyle } from '@/lib/community/sanctuary/archetypes'
import type { CompendiumPickerItem } from '@/lib/community/sanctuary/compendium-picker'
import {
  KEEPER_GUILDS,
  PROJECT_KIND_META,
  PROJECT_STATUS_META,
  STORAGE_STYLE_DETAILS,
  getWorkingFormatMeta,
  guildNameFor,
  type ChecklistItem,
  type ProjectShareTier,
  type SanctuaryProjectItemRecord,
  type SanctuaryProjectKind,
  type SanctuaryProjectRecord,
  type SanctuaryProjectShareRecord,
  type SanctuaryProjectStatus,
  type WorkingTableRecord,
} from '@/lib/community/sanctuary/working-table'

export interface BosOption {
  id: string
  title: string
  entryDate: string
}

export interface UploadOption {
  id: string
  caption: string
  kind: string
  mimeType: string
}

interface Props {
  initialStorageStyle: StorageStyle
  initialProjects: SanctuaryProjectRecord[]
  initialItemsByProject: Record<string, SanctuaryProjectItemRecord[]>
  initialSharesByProject: Record<string, SanctuaryProjectShareRecord[]>
  initialWorkingTables: WorkingTableRecord[]
  bosEntries: BosOption[]
  uploads: UploadOption[]
  bosTitle: string
}

const STORAGE_STYLES: StorageStyle[] = [
  'cluttered_desk',
  'filing_cabinet',
  'apothecary_cubbies',
  'folio_chest',
]

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export default function ProjectsStorageClient({
  initialStorageStyle,
  initialProjects,
  initialItemsByProject,
  initialSharesByProject,
  initialWorkingTables,
  bosEntries,
  uploads,
  bosTitle,
}: Props) {
  const { playMicro } = useAtmosphere()

  const [storageStyle, setStorageStyle] = useState<StorageStyle>(initialStorageStyle)
  const [projects, setProjects] = useState<SanctuaryProjectRecord[]>(initialProjects)
  const [itemsByProject, setItemsByProject] = useState<Record<string, SanctuaryProjectItemRecord[]>>(initialItemsByProject)
  const [sharesByProject, setSharesByProject] = useState<Record<string, SanctuaryProjectShareRecord[]>>(initialSharesByProject)
  const [workingTables] = useState<WorkingTableRecord[]>(initialWorkingTables)

  // Filters
  const [search, setSearch] = useState('')
  const [kindFilter, setKindFilter] = useState<'all' | SanctuaryProjectKind | 'archived'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | SanctuaryProjectStatus>('all')
  const [guildFilter, setGuildFilter] = useState<string>('all')

  // Selected project for detail view
  const [selectedId, setSelectedId] = useState<string | null>(
    initialProjects.find(p => !p.archived && p.kind !== 'folder')?.id ?? initialProjects[0]?.id ?? null
  )

  // New project composer
  const [showNew, setShowNew] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newKind, setNewKind] = useState<SanctuaryProjectKind>('project')
  const [newStatus, setNewStatus] = useState<SanctuaryProjectStatus>('idea')
  const [newGuildId, setNewGuildId] = useState('')
  const [newParentId, setNewParentId] = useState('')

  // Project editor state (synced with selectedId)
  const selectedProject = useMemo(() => projects.find(p => p.id === selectedId) ?? null, [projects, selectedId])
  const selectedItems = useMemo(
    () => (selectedId ? [...(itemsByProject[selectedId] ?? [])].sort((a, b) => a.sortOrder - b.sortOrder) : []),
    [itemsByProject, selectedId]
  )
  const selectedShares = useMemo(
    () => (selectedId ? sharesByProject[selectedId] ?? [] : []),
    [sharesByProject, selectedId]
  )

  const [editTitle, setEditTitle] = useState('')
  const [editKind, setEditKind] = useState<SanctuaryProjectKind>('project')
  const [editStatus, setEditStatus] = useState<SanctuaryProjectStatus>('idea')
  const [editGuildId, setEditGuildId] = useState('')
  const [editParentId, setEditParentId] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [editChecklist, setEditChecklist] = useState<ChecklistItem[]>([])
  const [newCheckText, setNewCheckText] = useState('')

  // Attach item panel state
  const [attachTab, setAttachTab] = useState<'compendium' | 'note' | 'link' | 'working_table' | 'bos_entry' | 'upload'>('compendium')
  const [compQ, setCompQ] = useState('')
  const [compHits, setCompHits] = useState<CompendiumPickerItem[]>([])
  const [noteLabel, setNoteLabel] = useState('')
  const [noteBody, setNoteBody] = useState('')
  const [linkLabel, setLinkLabel] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [pickWtId, setPickWtId] = useState('')
  const [pickBosId, setPickBosId] = useState('')
  const [pickUploadId, setPickUploadId] = useState('')

  // Explicit sharing panel state
  const [showSharePanel, setShowSharePanel] = useState(false)
  const [shareTier, setShareTier] = useState<ProjectShareTier>('guild_submission')
  const [shareGuildId, setShareGuildId] = useState('')

  const [toast, setToast] = useState<string | null>(null)
  const flash = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(prev => (prev === msg ? null : prev)), 4000)
  }, [])

  useEffect(() => {
    if (!selectedProject) return
    setEditTitle(selectedProject.title)
    setEditKind(selectedProject.kind)
    setEditStatus(selectedProject.status)
    setEditGuildId(selectedProject.guildId ?? '')
    setEditParentId(selectedProject.parentId ?? '')
    setEditNotes(selectedProject.notes)
    setEditChecklist(selectedProject.checklist)
    setShareGuildId(selectedProject.guildId ?? KEEPER_GUILDS[0].id)
  }, [selectedProject])

  // Compendium search for attaching entries
  useEffect(() => {
    const q = compQ.trim()
    if (!q) {
      setCompHits([])
      return
    }
    const t = window.setTimeout(() => {
      fetch('/api/community/sanctuary/compendium?q=' + encodeURIComponent(q) + '&limit=12')
        .then(r => r.json())
        .then(d => {
          if (d.ok && Array.isArray(d.items)) setCompHits(d.items)
        })
        .catch(() => {})
    }, 220)
    return () => window.clearTimeout(t)
  }, [compQ])

  const changeStorageStyle = async (style: StorageStyle) => {
    setStorageStyle(style)
    playMicro(style === 'filing_cabinet' ? 'footstep' : 'parchment')
    await fetch('/api/community/sanctuary/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storageStyle: style }),
    }).catch(() => {})
  }

  const folders = useMemo(
    () => projects.filter(p => p.kind === 'folder' && !p.archived),
    [projects]
  )

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase()
    return projects.filter(p => {
      if (kindFilter === 'archived') {
        if (!p.archived) return false
      } else {
        if (p.archived) return false
        if (kindFilter !== 'all' && p.kind !== kindFilter) return false
      }
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (guildFilter !== 'all' && p.guildId !== guildFilter) return false
      if (q && !p.title.toLowerCase().includes(q) && !p.notes.toLowerCase().includes(q)) return false
      return true
    })
  }, [projects, search, kindFilter, statusFilter, guildFilter])

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    const res = await fetch('/api/community/sanctuary/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: newTitle.trim(),
        kind: newKind,
        status: newStatus,
        guildId: newGuildId || null,
        parentId: newKind === 'folder' ? null : newParentId || null,
      }),
    })
    const data = await res.json()
    if (!res.ok || !data.ok) {
      flash(data.message || 'Could not create project.')
      return
    }
    const created: SanctuaryProjectRecord = data.project
    setProjects(prev => [created, ...prev])
    setSelectedId(created.id)
    setNewTitle('')
    setShowNew(false)
    playMicro('parchment')
    flash(`Created "${created.title}".`)
  }

  const handleSaveProject = async (overrides?: Partial<{ archived: boolean; checklist: ChecklistItem[] }>) => {
    if (!selectedProject) return
    const res = await fetch('/api/community/sanctuary/projects/' + encodeURIComponent(selectedProject.id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: editTitle.trim() || 'Untitled Project',
        kind: editKind,
        status: editStatus,
        guildId: editGuildId || null,
        parentId: editKind === 'folder' ? null : editParentId || null,
        notes: editNotes,
        checklist: overrides?.checklist ?? editChecklist,
        archived: overrides?.archived !== undefined ? overrides.archived : selectedProject.archived,
      }),
    })
    const data = await res.json()
    if (!res.ok || !data.ok) {
      flash(data.message || 'Could not save changes.')
      return
    }
    const updated: SanctuaryProjectRecord = data.project
    setProjects(prev => prev.map(p => (p.id === updated.id ? { ...updated, itemCount: selectedItems.length } : p)))
    playMicro('parchment')
    flash('Project saved.')
  }

  const handleDeleteProject = async () => {
    if (!selectedProject) return
    if (!window.confirm(`Delete "${selectedProject.title}"? Deleting removes project links only — your Book of Shadows entries, uploads, and Working Tables stay safe.`)) {
      return
    }
    const res = await fetch('/api/community/sanctuary/projects/' + encodeURIComponent(selectedProject.id), {
      method: 'DELETE',
    })
    if (res.ok) {
      const rest = projects.filter(p => p.id !== selectedProject.id)
      setProjects(rest)
      setSelectedId(rest[0]?.id ?? null)
      flash('Project deleted.')
    }
  }

  const attachItem = async (payload: Record<string, unknown>) => {
    if (!selectedProject) return
    const res = await fetch(`/api/community/sanctuary/projects/${encodeURIComponent(selectedProject.id)}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await res.json()
    if (!res.ok || !data.ok) {
      flash(data.message || 'Could not attach item.')
      return false
    }
    const item: SanctuaryProjectItemRecord = data.item
    setItemsByProject(prev => ({
      ...prev,
      [selectedProject.id]: [...(prev[selectedProject.id] ?? []), item],
    }))
    setProjects(prev =>
      prev.map(p => (p.id === selectedProject.id ? { ...p, itemCount: (p.itemCount ?? 0) + 1 } : p))
    )
    playMicro('chime')
    flash('Attached to project.')
    return true
  }

  const removeItem = async (itemId: string) => {
    if (!selectedProject) return
    const res = await fetch(
      `/api/community/sanctuary/projects/${encodeURIComponent(selectedProject.id)}/items?itemId=${encodeURIComponent(itemId)}`,
      { method: 'DELETE' }
    )
    if (res.ok) {
      setItemsByProject(prev => ({
        ...prev,
        [selectedProject.id]: (prev[selectedProject.id] ?? []).filter(i => i.id !== itemId),
      }))
      setProjects(prev =>
        prev.map(p => (p.id === selectedProject.id ? { ...p, itemCount: Math.max(0, (p.itemCount ?? 1) - 1) } : p))
      )
    }
  }

  const moveItem = async (idx: number, dir: -1 | 1) => {
    if (!selectedProject) return
    const list = [...selectedItems]
    const target = idx + dir
    if (target < 0 || target >= list.length) return
    const [moved] = list.splice(idx, 1)
    list.splice(target, 0, moved)
    const reordered = list.map((it, i) => ({ ...it, sortOrder: i }))
    setItemsByProject(prev => ({ ...prev, [selectedProject.id]: reordered }))
    await fetch(`/api/community/sanctuary/projects/${encodeURIComponent(selectedProject.id)}/items`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedIds: reordered.map(i => i.id) }),
    }).catch(() => {})
  }

  const handleCopyToBos = async (markCompleted: boolean) => {
    if (!selectedProject) return
    const res = await fetch('/api/community/sanctuary/projects/' + encodeURIComponent(selectedProject.id), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'copy_to_bos', markCompleted }),
    })
    const data = await res.json()
    if (!res.ok || !data.ok) {
      flash(data.message || 'Could not copy to Book of Shadows.')
      return
    }
    setProjects(prev =>
      prev.map(p =>
        p.id === selectedProject.id
          ? { ...p, bosEntryId: data.bosEntryId, status: markCompleted ? 'completed' : p.status }
          : p
      )
    )
    playMicro('parchment')
    flash(markCompleted ? `We saved a copy of this project to ${bosTitle} and marked the project as complete.` : `We saved a copy of this project to your ${bosTitle}.`)
  }

  const handleCreateShare = async () => {
    if (!selectedProject) return
    const res = await fetch(`/api/community/sanctuary/projects/${encodeURIComponent(selectedProject.id)}/shares`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tier: shareTier,
        guildId: shareTier === 'guild_submission' ? shareGuildId : shareGuildId || null,
      }),
    })
    const data = await res.json()
    if (!res.ok || !data.ok) {
      flash(data.message || 'Could not share project.')
      return
    }
    const share: SanctuaryProjectShareRecord = data.share
    setSharesByProject(prev => ({
      ...prev,
      [selectedProject.id]: [share, ...(prev[selectedProject.id] ?? [])],
    }))
    setShowSharePanel(false)
    playMicro('chime')
    flash('You’ve shared a copy of this project. You can stop sharing it at any time.')
  }

  const handleRevokeShare = async (shareId: string) => {
    if (!selectedProject) return
    const res = await fetch(
      `/api/community/sanctuary/projects/${encodeURIComponent(selectedProject.id)}/shares?shareId=${encodeURIComponent(shareId)}`,
      { method: 'DELETE' }
    )
    if (res.ok) {
      const now = new Date().toISOString()
      setSharesByProject(prev => ({
        ...prev,
        [selectedProject.id]: (prev[selectedProject.id] ?? []).map(s =>
          s.id === shareId ? { ...s, revokedAt: now } : s
        ),
      }))
      flash('Share revoked immediately.')
    }
  }

  const styleMeta = STORAGE_STYLE_DETAILS[storageStyle]
  const templates = workingTables.filter(t => t.isTemplate)
  const activeTables = workingTables.filter(t => !t.isTemplate)

  // Group projects by kind/guild for Apothecary Cubbies view
  const cubbyGroups = useMemo(() => {
    const map = new Map<string, SanctuaryProjectRecord[]>()
    for (const p of filteredProjects) {
      const key = guildNameFor(p.guildId) ?? PROJECT_KIND_META[p.kind].label
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(p)
    }
    return Array.from(map.entries())
  }, [filteredProjects])

  return (
    <div style={{ maxWidth: 1180, margin: '0 auto', padding: '16px 14px 48px' }}>
      {/* Top nav bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <a href="/community/sanctuary" style={{ fontSize: 13, color: 'var(--muted)', textDecoration: 'none' }}>
            ← Back to Sanctuary
          </a>
          <span style={{ color: 'var(--line)' }}>·</span>
          <a href="/community/sanctuary/working-table" style={{ fontSize: 13, color: 'var(--accent)', textDecoration: 'none' }}>
            ✦ Open Working Table &amp; Craft a Working
          </a>
        </div>

        <button
          type="button"
          onClick={() => setShowNew(v => !v)}
          style={{
            padding: '7px 14px',
            borderRadius: 999,
            border: 'none',
            background: 'var(--btn-bg)',
            color: 'var(--btn-fg)',
            fontWeight: 600,
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          + New Project / Folder
        </button>
      </div>

      {toast && (
        <div
          role="status"
          style={{
            marginBottom: 14,
            padding: '10px 14px',
            borderRadius: 'var(--radius)',
            border: '1px solid var(--accent)',
            background: 'rgba(212, 164, 150,0.14)',
            fontSize: 13,
          }}
        >
          {toast}
        </div>
      )}

      {/* Header & 4 Storage Style Switcher */}
      <div
        style={{
          padding: 18,
          borderRadius: 'var(--radius)',
          border: '1px solid var(--line)',
          background: 'var(--surface)',
          marginBottom: 16,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 23 }}>
              {styleMeta.icon} Projects &amp; Research Storage — {styleMeta.label}
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
              {styleMeta.tagline} Everything here stays private unless you choose to share a copy.
            </p>
          </div>

          <div role="group" aria-label="Storage style" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {STORAGE_STYLES.map(st => {
              const m = STORAGE_STYLE_DETAILS[st]
              const active = storageStyle === st
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => void changeStorageStyle(st)}
                  aria-pressed={active}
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
                  {m.icon} {m.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* New Project Form */}
        {showNew && (
          <form
            onSubmit={handleCreateProject}
            style={{
              marginTop: 14,
              paddingTop: 14,
              borderTop: '1px solid var(--line)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: 8,
              alignItems: 'end',
            }}
          >
            <div>
              <label htmlFor="new-proj-title" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
                Title
              </label>
              <input
                id="new-proj-title"
                required
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                placeholder="e.g., Imbolc Brigid Cross Study"
                style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
              />
            </div>
            <div>
              <label htmlFor="new-proj-kind" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
                Kind
              </label>
              <select
                id="new-proj-kind"
                value={newKind}
                onChange={e => setNewKind(e.target.value as SanctuaryProjectKind)}
                style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
              >
                <option value="project">✦ Project</option>
                <option value="research">📚 Research</option>
                <option value="wip">🕯 Work in Progress</option>
                <option value="folder">🗂 Folder</option>
              </select>
            </div>
            <div>
              <label htmlFor="new-proj-status" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
                Status
              </label>
              <select
                id="new-proj-status"
                value={newStatus}
                onChange={e => setNewStatus(e.target.value as SanctuaryProjectStatus)}
                style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
              >
                <option value="idea">Idea</option>
                <option value="in_progress">In Progress</option>
                <option value="ready">Ready</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div>
              <label htmlFor="new-proj-guild" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
                Guild Tag (optional)
              </label>
              <select
                id="new-proj-guild"
                value={newGuildId}
                onChange={e => setNewGuildId(e.target.value)}
                style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
              >
                <option value="">None</option>
                {KEEPER_GUILDS.map(g => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            {newKind !== 'folder' && folders.length > 0 && (
              <div>
                <label htmlFor="new-proj-parent" style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
                  Inside Folder
                </label>
                <select
                  id="new-proj-parent"
                  value={newParentId}
                  onChange={e => setNewParentId(e.target.value)}
                  style={{ width: '100%', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
                >
                  <option value="">Top level</option>
                  {folders.map(f => (
                    <option key={f.id} value={f.id}>
                      {f.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <button
              type="submit"
              style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: 'var(--btn-bg)', color: 'var(--btn-fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
            >
              Create
            </button>
          </form>
        )}

        {/* Search & Filter Row */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 14 }}>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Filter projects & notes..."
            style={{ flex: '1 1 200px', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
          />
          {(['all', 'project', 'research', 'wip', 'folder', 'archived'] as const).map(k => (
            <button
              key={k}
              type="button"
              onClick={() => setKindFilter(k)}
              style={{
                padding: '5px 10px',
                borderRadius: 999,
                border: kindFilter === k ? '1px solid var(--accent)' : '1px solid var(--line)',
                background: kindFilter === k ? 'rgba(212, 164, 150,0.16)' : 'transparent',
                color: kindFilter === k ? 'var(--accent)' : 'var(--muted)',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              {k === 'all' ? 'All' : k === 'archived' ? 'Archived' : PROJECT_KIND_META[k].label}
            </button>
          ))}
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as 'all' | SanctuaryProjectStatus)}
            style={{ padding: '6px 9px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12 }}
          >
            <option value="all">Any status</option>
            <option value="idea">Idea</option>
            <option value="in_progress">In Progress</option>
            <option value="ready">Ready</option>
            <option value="completed">Completed</option>
          </select>
          <select
            aria-label="Filter by guild"
            value={guildFilter}
            onChange={e => setGuildFilter(e.target.value)}
            style={{ padding: '6px 9px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12 }}
          >
            <option value="all">All guilds</option>
            {KEEPER_GUILDS.map(g => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Working Tables & Templates Strip */}
      <section
        style={{
          marginBottom: 18,
          padding: 14,
          borderRadius: 'var(--radius)',
          border: '1px solid var(--line)',
          background: 'var(--surface)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <strong style={{ fontSize: 14.5 }}>
            ✦ Working Tables ({activeTables.length}) &amp; Reusable Templates ({templates.length})
          </strong>
          <a href="/community/sanctuary/working-table" style={{ fontSize: 12.5, color: 'var(--accent)', textDecoration: 'none' }}>
            + Craft a New Working →
          </a>
        </div>
        {workingTables.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>
            You haven’t started a Working Table yet. Create one to arrange herbs, crystals, candles, and ideas from The Purple Door Compendium.
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 4 }}>
            {workingTables.slice(0, 10).map(wt => (
              <a
                key={wt.id}
                href={
                  wt.isTemplate
                    ? '/community/sanctuary/working-table?template=' + encodeURIComponent(wt.id)
                    : '/community/sanctuary/working-table/' + encodeURIComponent(wt.id)
                }
                style={{
                  minWidth: 210,
                  maxWidth: 250,
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: wt.isTemplate ? '1px dashed var(--accent)' : '1px solid var(--line)',
                  background: 'var(--bg)',
                  textDecoration: 'none',
                  color: 'var(--fg)',
                  flexShrink: 0,
                }}
              >
                <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 3 }}>
                  {getWorkingFormatMeta(wt.workingFormat).icon} {wt.title}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                  {wt.isTemplate ? 'Use template →' : `${wt.status} · ${wt.layout.items.length} items`}
                </div>
              </a>
            ))}
          </div>
        )}
      </section>

      {/* Main Split: Storage View (in chosen style) + Selected Project Detail */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: 18, alignItems: 'start' }}>
        {/* LEFT: 4 STORAGE STYLE RENDERERS */}
        <section aria-label={`${styleMeta.label} view`}>
          {filteredProjects.length === 0 ? (
            <div style={{ padding: 28, borderRadius: 'var(--radius)', border: '1px dashed var(--line)', textAlign: 'center', color: 'var(--muted)', fontSize: 13.5 }}>
              Start a project, a research folder, or a Working Table. Everything here stays private to you.
            </div>
          ) : storageStyle === 'cluttered_desk' ? (
            /* 1. CLUTTERED DESK — tactile pinned parchment cards */
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
              {filteredProjects.map((p, idx) => {
                const active = p.id === selectedId
                const rot = idx % 3 === 0 ? '-0.6deg' : idx % 3 === 1 ? '0.5deg' : '0deg'
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(p.id)
                      playMicro('parchment')
                    }}
                    style={{
                      textAlign: 'left',
                      padding: 14,
                      borderRadius: 10,
                      border: active ? '2px solid var(--accent)' : '1px solid var(--line)',
                      background: active
                        ? 'linear-gradient(155deg, rgba(212, 164, 150,0.18), var(--surface))'
                        : 'var(--surface)',
                      color: 'var(--fg)',
                      cursor: 'pointer',
                      transform: `rotate(${rot})`,
                      boxShadow: '0 4px 14px rgba(0,0,0,0.18)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--muted)', marginBottom: 6 }}>
                      <span>{PROJECT_KIND_META[p.kind].icon} {PROJECT_KIND_META[p.kind].label}</span>
                      <span>{PROJECT_STATUS_META[p.status].mark} {PROJECT_STATUS_META[p.status].label}</span>
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 5 }}>{p.title}</div>
                    {p.guildId && (
                      <div style={{ fontSize: 11.5, color: 'var(--accent)', marginBottom: 4 }}>{guildNameFor(p.guildId)}</div>
                    )}
                    <div style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.4 }}>
                      {p.notes ? p.notes.slice(0, 78) + (p.notes.length > 78 ? '…' : '') : 'No notes yet'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 8 }}>
                      {p.itemCount ?? 0} item{(p.itemCount ?? 0) === 1 ? '' : 's'} · {p.checklist.length} tasks
                    </div>
                  </button>
                )
              })}
            </div>
          ) : storageStyle === 'filing_cabinet' ? (
            /* 2. FILING CABINET — tabbed wooden/brass drawers & clean index rows */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {filteredProjects.map(p => {
                const active = p.id === selectedId
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(p.id)
                      playMicro('footstep')
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '10px 14px',
                      borderRadius: '8px 8px 4px 4px',
                      border: active ? '1px solid var(--accent)' : '1px solid var(--line)',
                      borderLeft: active ? '5px solid var(--accent)' : '5px solid rgba(212, 164, 150,0.35)',
                      background: active ? 'rgba(212, 164, 150,0.14)' : 'var(--surface)',
                      color: 'var(--fg)',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>
                        {PROJECT_KIND_META[p.kind].icon} {p.title}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        {guildNameFor(p.guildId) ?? PROJECT_KIND_META[p.kind].label} · {p.itemCount ?? 0} items
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        padding: '3px 9px',
                        borderRadius: 4,
                        border: '1px solid var(--line)',
                        background: 'var(--bg)',
                        color: 'var(--accent)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {PROJECT_STATUS_META[p.status].label}
                    </span>
                  </button>
                )
              })}
            </div>
          ) : storageStyle === 'apothecary_cubbies' ? (
            /* 3. APOTHECARY CUBBIES — compact labeled pigeonholes by guild/category */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {cubbyGroups.map(([groupName, groupProjects]) => (
                <div
                  key={groupName}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    border: '1px solid var(--line)',
                    background: 'var(--surface)',
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--accent)', marginBottom: 8 }}>
                    🧪 {groupName} ({groupProjects.length})
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
                    {groupProjects.map(p => {
                      const active = p.id === selectedId
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedId(p.id)
                            playMicro('chime')
                          }}
                          style={{
                            textAlign: 'left',
                            padding: 10,
                            borderRadius: 8,
                            border: active ? '2px solid var(--accent)' : '1px solid var(--line)',
                            background: active ? 'rgba(212, 164, 150,0.16)' : 'var(--bg)',
                            color: 'var(--fg)',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{p.title}</div>
                          <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                            {PROJECT_STATUS_META[p.status].mark} {PROJECT_STATUS_META[p.status].label} · {p.itemCount ?? 0}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* 4. FOLIO CHEST — bound archival folios & leather-spined dossier cards */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filteredProjects.map(p => {
                const active = p.id === selectedId
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(p.id)
                      playMicro('parchment')
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '14px 16px',
                      borderRadius: 8,
                      border: active ? '1px solid var(--accent)' : '1px solid var(--line)',
                      borderLeft: '10px solid ' + (active ? '#d4a496' : '#5a3a72'),
                      background: active
                        ? 'linear-gradient(90deg, rgba(212, 164, 150,0.16), var(--surface))'
                        : 'var(--surface)',
                      color: 'var(--fg)',
                      cursor: 'pointer',
                      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <strong style={{ fontSize: 15 }}>📕 {p.title}</strong>
                      <span style={{ fontSize: 11.5, color: 'var(--accent)' }}>
                        {PROJECT_STATUS_META[p.status].mark} {PROJECT_STATUS_META[p.status].label}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      {PROJECT_KIND_META[p.kind].label}
                      {p.guildId ? ` · ${guildNameFor(p.guildId)}` : ''}
                      {` · ${p.itemCount ?? 0} bound item${(p.itemCount ?? 0) === 1 ? '' : 's'}`}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </section>

        {/* RIGHT: SELECTED PROJECT DETAIL, ITEMS, CHECKLIST & EXPLICIT SHARING */}
        <section
          aria-label="Project details"
          style={{
            padding: 16,
            borderRadius: 'var(--radius)',
            border: '1px solid var(--line)',
            background: 'var(--surface)',
          }}
        >
          {!selectedProject ? (
            <div style={{ color: 'var(--muted)', fontSize: 13.5, padding: 12 }}>
              Choose a {styleMeta.unitName.toLowerCase()} from the list to inspect or edit its notes, checklist, attached research, and sharing settings.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                <input
                  aria-label="Project title"
                  value={editTitle}
                  onChange={e => setEditTitle(e.target.value)}
                  style={{
                    flex: '1 1 220px',
                    fontSize: 18,
                    fontWeight: 600,
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: '1px solid var(--line)',
                    background: 'var(--bg)',
                    color: 'var(--fg)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => void handleSaveProject()}
                  style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: 'var(--btn-bg)', color: 'var(--btn-fg)', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}
                >
                  Save Changes
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
                <select
                  aria-label="Project kind"
                  value={editKind}
                  onChange={e => setEditKind(e.target.value as SanctuaryProjectKind)}
                  style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12.5 }}
                >
                  <option value="project">✦ Project</option>
                  <option value="research">📚 Research</option>
                  <option value="wip">🕯 Work in Progress</option>
                  <option value="folder">🗂 Folder</option>
                </select>
                <select
                  aria-label="Project status"
                  value={editStatus}
                  onChange={e => setEditStatus(e.target.value as SanctuaryProjectStatus)}
                  style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12.5 }}
                >
                  <option value="idea">Idea</option>
                  <option value="in_progress">In Progress</option>
                  <option value="ready">Ready</option>
                  <option value="completed">Completed</option>
                </select>
                <select
                  aria-label="Project guild"
                  value={editGuildId}
                  onChange={e => setEditGuildId(e.target.value)}
                  style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12.5 }}
                >
                  <option value="">No guild tag</option>
                  {KEEPER_GUILDS.map(g => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                {editKind !== 'folder' && folders.filter(f => f.id !== selectedProject.id).length > 0 && (
                  <select
                    aria-label="Parent folder"
                    value={editParentId}
                    onChange={e => setEditParentId(e.target.value)}
                    style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12.5 }}
                  >
                    <option value="">Top level</option>
                    {folders
                      .filter(f => f.id !== selectedProject.id)
                      .map(f => (
                        <option key={f.id} value={f.id}>
                          🗂 {f.title}
                        </option>
                      ))}
                  </select>
                )}
              </div>

              {/* Private Notes */}
              <div>
                <label htmlFor="proj-notes" style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}>
                  Private Notes
                </label>
                <textarea
                  id="proj-notes"
                  rows={4}
                  value={editNotes}
                  onChange={e => setEditNotes(e.target.value)}
                  placeholder="Research notes, hypotheses, sources, seasonal plans..."
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 13 }}
                />
              </div>

              {/* Checklist */}
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>Checklist ({editChecklist.length})</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 8 }}>
                  {editChecklist.map(c => (
                    <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                      <input
                        type="checkbox"
                        checked={c.done}
                        onChange={() => {
                          const next = editChecklist.map(x => (x.id === c.id ? { ...x, done: !x.done } : x))
                          setEditChecklist(next)
                          void handleSaveProject({ checklist: next })
                        }}
                      />
                      <span style={{ flex: 1, textDecoration: c.done ? 'line-through' : 'none', color: c.done ? 'var(--muted)' : 'var(--fg)' }}>
                        {c.text}
                      </span>
                      <button
                        type="button"
                        onClick={e => {
                          e.preventDefault()
                          const next = editChecklist.filter(x => x.id !== c.id)
                          setEditChecklist(next)
                          void handleSaveProject({ checklist: next })
                        }}
                        style={{ border: 'none', background: 'transparent', color: 'var(--muted)', cursor: 'pointer' }}
                      >
                        ✕
                      </button>
                    </label>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    value={newCheckText}
                    onChange={e => setNewCheckText(e.target.value)}
                    placeholder="Add checklist item..."
                    style={{ flex: 1, padding: '6px 9px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12.5 }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCheckText.trim()) return
                      const next = [...editChecklist, { id: uid('chk'), text: newCheckText.trim(), done: false }]
                      setEditChecklist(next)
                      setNewCheckText('')
                      void handleSaveProject({ checklist: next })
                    }}
                    style={{ padding: '6px 11px', borderRadius: 8, border: '1px solid var(--line)', background: 'transparent', color: 'var(--fg)', fontSize: 12.5, cursor: 'pointer' }}
                  >
                    + Add
                  </button>
                </div>
              </div>

              {/* Attached Items */}
              <div style={{ paddingTop: 10, borderTop: '1px solid var(--line)' }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
                  Attached Research &amp; Items ({selectedItems.length})
                </div>

                {selectedItems.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--muted)', marginBottom: 10 }}>
                    Nothing attached yet. Link Compendium entries, Working Tables, {bosTitle} entries, uploads, notes, or https links below.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
                    {selectedItems.map((it, idx) => (
                      <div
                        key={it.id}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 8,
                          border: '1px solid var(--line)',
                          background: 'var(--bg)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: 8,
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 600 }}>
                            {it.itemKind === 'codex'
                              ? '📖 '
                              : it.itemKind === 'working_table'
                                ? '✦ '
                                : it.itemKind === 'bos_entry'
                                  ? '❖ '
                                  : it.itemKind === 'upload'
                                    ? '📎 '
                                    : it.itemKind === 'link'
                                      ? '🔗 '
                                      : '📝 '}
                            {it.label || it.keeperId || it.url || 'Attached item'}
                          </div>
                          {it.body && <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{it.itemKind === 'bos_entry' ? <BosEntryBody body={it.body} markdown={false} /> : it.body}</div>}
                          {it.itemKind === 'working_table' && it.workingTableId && (
                            <a href={'/community/sanctuary/working-table/' + encodeURIComponent(it.workingTableId)} style={{ fontSize: 12, color: 'var(--accent)' }}>
                              Open Working Table →
                            </a>
                          )}
                          {it.itemKind === 'codex' && it.label && (
                            <a href={'/community/search?q=' + encodeURIComponent(it.label)} style={{ fontSize: 12, color: 'var(--accent)' }}>
                              Open in Compendium →
                            </a>
                          )}
                          {it.itemKind === 'link' && it.url && (
                            <a href={it.url} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: 'var(--accent)' }}>
                              {it.url}
                            </a>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button type="button" onClick={() => void moveItem(idx, -1)} disabled={idx === 0} aria-label="Move up" style={{ padding: '2px 6px', borderRadius: 5, border: '1px solid var(--line)', background: 'transparent', color: 'var(--fg)', fontSize: 11, cursor: 'pointer' }}>↑</button>
                          <button type="button" onClick={() => void moveItem(idx, 1)} disabled={idx === selectedItems.length - 1} aria-label="Move down" style={{ padding: '2px 6px', borderRadius: 5, border: '1px solid var(--line)', background: 'transparent', color: 'var(--fg)', fontSize: 11, cursor: 'pointer' }}>↓</button>
                          <button type="button" onClick={() => void removeItem(it.id)} aria-label="Remove item" style={{ padding: '2px 6px', borderRadius: 5, border: '1px solid var(--line)', background: 'transparent', color: 'var(--muted)', fontSize: 11, cursor: 'pointer' }}>✕</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Attach Item Tabs */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
                  {(
                    [
                      ['compendium', '📖 Compendium'],
                      ['note', '📝 Note'],
                      ['link', '🔗 Link'],
                      ['working_table', '✦ Working Table'],
                      ['bos_entry', `❖ ${bosTitle}`],
                      ['upload', '📎 Upload'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setAttachTab(k)}
                      style={{
                        padding: '4px 9px',
                        borderRadius: 999,
                        border: attachTab === k ? '1px solid var(--accent)' : '1px solid var(--line)',
                        background: attachTab === k ? 'rgba(212, 164, 150,0.16)' : 'transparent',
                        color: attachTab === k ? 'var(--accent)' : 'var(--muted)',
                        fontSize: 11.5,
                        cursor: 'pointer',
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {attachTab === 'compendium' && (
                  <div>
                    <input
                      value={compQ}
                      onChange={e => setCompQ(e.target.value)}
                      placeholder="Search Compendium to attach (e.g., Boline, Mugwort, Samhain)..."
                      style={{ width: '100%', padding: '6px 9px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12.5 }}
                    />
                    {compHits.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6, maxHeight: 170, overflowY: 'auto' }}>
                        {compHits.map(h => (
                          <button
                            key={h.keeperId}
                            type="button"
                            onClick={() => {
                              void attachItem({ itemKind: 'codex', keeperId: h.keeperId, label: h.name })
                              setCompQ('')
                              setCompHits([])
                            }}
                            style={{
                              textAlign: 'left',
                              padding: '6px 9px',
                              borderRadius: 6,
                              border: '1px solid var(--line)',
                              background: 'var(--bg)',
                              color: 'var(--fg)',
                              fontSize: 12.5,
                              cursor: 'pointer',
                              display: 'flex',
                              justifyContent: 'space-between',
                            }}
                          >
                            <span>{h.name} ({h.type})</span>
                            <span style={{ color: 'var(--accent)' }}>+ Attach</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {attachTab === 'note' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <input value={noteLabel} onChange={e => setNoteLabel(e.target.value)} placeholder="Note heading (optional)" style={{ padding: '6px 9px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12.5 }} />
                    <textarea rows={2} value={noteBody} onChange={e => setNoteBody(e.target.value)} placeholder="Research excerpt or observation..." style={{ padding: '6px 9px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12.5 }} />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!noteBody.trim()) return
                        const ok = await attachItem({ itemKind: 'note', label: noteLabel.trim() || 'Note', body: noteBody.trim() })
                        if (ok) {
                          setNoteLabel('')
                          setNoteBody('')
                        }
                      }}
                      style={{ alignSelf: 'flex-start', padding: '6px 12px', borderRadius: 8, border: '1px solid var(--accent)', background: 'transparent', color: 'var(--accent)', fontSize: 12.5, cursor: 'pointer' }}
                    >
                      + Attach Note
                    </button>
                  </div>
                )}

                {attachTab === 'link' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <input value={linkLabel} onChange={e => setLinkLabel(e.target.value)} placeholder="Link label" style={{ padding: '6px 9px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12.5 }} />
                    <input value={linkUrl} onChange={e => setLinkUrl(e.target.value)} placeholder="https://..." style={{ padding: '6px 9px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12.5 }} />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!linkUrl.trim()) return
                        const ok = await attachItem({ itemKind: 'link', label: linkLabel.trim() || linkUrl.trim(), url: linkUrl.trim() })
                        if (ok) {
                          setLinkLabel('')
                          setLinkUrl('')
                        }
                      }}
                      style={{ alignSelf: 'flex-start', padding: '6px 12px', borderRadius: 8, border: '1px solid var(--accent)', background: 'transparent', color: 'var(--accent)', fontSize: 12.5, cursor: 'pointer' }}
                    >
                      + Attach Link
                    </button>
                  </div>
                )}

                {attachTab === 'working_table' && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <select value={pickWtId} onChange={e => setPickWtId(e.target.value)} style={{ flex: 1, padding: '6px 9px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12.5 }}>
                      <option value="">Select a Working Table...</option>
                      {workingTables.map(wt => (
                        <option key={wt.id} value={wt.id}>{wt.title}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        const wt = workingTables.find(t => t.id === pickWtId)
                        if (!wt) return
                        await attachItem({ itemKind: 'working_table', workingTableId: wt.id, label: wt.title })
                        setPickWtId('')
                      }}
                      style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid var(--accent)', background: 'transparent', color: 'var(--accent)', fontSize: 12.5, cursor: 'pointer' }}
                    >
                      + Attach
                    </button>
                  </div>
                )}

                {attachTab === 'bos_entry' && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <select value={pickBosId} onChange={e => setPickBosId(e.target.value)} style={{ flex: 1, padding: '6px 9px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12.5 }}>
                      <option value="">Select a {bosTitle} entry...</option>
                      {bosEntries.map(b => (
                        <option key={b.id} value={b.id}>{b.title} ({b.entryDate})</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        const b = bosEntries.find(x => x.id === pickBosId)
                        if (!b) return
                        await attachItem({ itemKind: 'bos_entry', bosEntryId: b.id, label: b.title })
                        setPickBosId('')
                      }}
                      style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid var(--accent)', background: 'transparent', color: 'var(--accent)', fontSize: 12.5, cursor: 'pointer' }}
                    >
                      + Attach
                    </button>
                  </div>
                )}

                {attachTab === 'upload' && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <select value={pickUploadId} onChange={e => setPickUploadId(e.target.value)} style={{ flex: 1, padding: '6px 9px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--fg)', fontSize: 12.5 }}>
                      <option value="">Select one of your uploads...</option>
                      {uploads.map(u => (
                        <option key={u.id} value={u.id}>{u.caption || u.mimeType} ({u.kind})</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        const u = uploads.find(x => x.id === pickUploadId)
                        if (!u) return
                        await attachItem({ itemKind: 'upload', uploadId: u.id, label: u.caption || u.mimeType })
                        setPickUploadId('')
                      }}
                      style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid var(--accent)', background: 'transparent', color: 'var(--accent)', fontSize: 12.5, cursor: 'pointer' }}
                    >
                      + Attach
                    </button>
                  </div>
                )}
              </div>

              {/* Project Actions: Copy/Move to BoS, Explicit Opt-In Sharing, Archive, Delete */}
              <div style={{ paddingTop: 12, borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => void handleCopyToBos(false)}
                    style={{ padding: '6px 11px', borderRadius: 8, border: '1px solid var(--accent)', background: 'rgba(212, 164, 150,0.12)', color: 'var(--accent)', fontSize: 12.5, cursor: 'pointer' }}
                  >
                    ❖ Copy to {bosTitle}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyToBos(true)}
                    style={{ padding: '6px 11px', borderRadius: 8, border: '1px solid var(--line)', background: 'transparent', color: 'var(--fg)', fontSize: 12.5, cursor: 'pointer' }}
                  >
                    Move to {bosTitle} &amp; Complete
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSharePanel(v => !v)}
                    style={{ padding: '6px 11px', borderRadius: 8, border: '1px solid var(--line)', background: 'transparent', color: 'var(--fg)', fontSize: 12.5, cursor: 'pointer' }}
                  >
                    ↗ Share a Copy…
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveProject({ archived: !selectedProject.archived })}
                    style={{ padding: '6px 11px', borderRadius: 8, border: '1px solid var(--line)', background: 'transparent', color: 'var(--muted)', fontSize: 12.5, cursor: 'pointer' }}
                  >
                    {selectedProject.archived ? 'Unarchive' : 'Archive'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteProject()}
                    style={{ padding: '6px 11px', borderRadius: 8, border: '1px solid var(--line)', background: 'transparent', color: '#e58a8a', fontSize: 12.5, cursor: 'pointer' }}
                  >
                    Delete
                  </button>
                </div>

                {/* Explicit Opt-In Sharing Panel */}
                {showSharePanel && (
                  <div style={{ padding: 12, borderRadius: 8, border: '1px solid var(--accent)', background: 'var(--bg)' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                      Share a copy of this project only if you wish
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 10px' }}>
                      You’ll be sharing this project’s title, notes, checklist, and items as they are right now. Your other Sanctuary projects and {bosTitle} will remain private. You can stop sharing this copy at any time.
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                      <select
                        value={shareTier}
                        onChange={e => setShareTier(e.target.value as ProjectShareTier)}
                        style={{ padding: '6px 9px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 12.5 }}
                      >
                        <option value="guild_submission">Submit to Guild Leader</option>
                        <option value="community_showcase">Share to Community Showcase</option>
                        <option value="ezine_pitch">Pitch to Purple Door eZine Editors</option>
                      </select>

                      {shareTier === 'guild_submission' && (
                        <select
                          value={shareGuildId}
                          onChange={e => setShareGuildId(e.target.value)}
                          style={{ padding: '6px 9px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--fg)', fontSize: 12.5 }}
                        >
                          {KEEPER_GUILDS.map(g => (
                            <option key={g.id} value={g.id}>{g.name}</option>
                          ))}
                        </select>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleCreateShare()}
                        style={{ padding: '6px 12px', borderRadius: 8, border: 'none', background: 'var(--btn-bg)', color: 'var(--btn-fg)', fontWeight: 600, fontSize: 12.5, cursor: 'pointer' }}
                      >
                        Confirm and Share This Copy
                      </button>
                    </div>
                  </div>
                )}

                {/* Active / Past Shares */}
                {selectedShares.length > 0 && (
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                    <strong style={{ color: 'var(--fg)' }}>Explicit Shares ({selectedShares.length}):</strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
                      {selectedShares.map(sh => (
                        <div
                          key={sh.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '6px 8px',
                            borderRadius: 6,
                            border: '1px solid var(--line)',
                            background: 'var(--bg)',
                          }}
                        >
                          <span>
                            {sh.tier === 'guild_submission'
                              ? `Guild Review (${guildNameFor(sh.guildId) ?? sh.guildId})`
                              : sh.tier === 'ezine_pitch'
                                ? 'eZine Pitch'
                                : 'Community Showcase'}
                            {sh.revokedAt ? ' · Revoked' : ' · Active'}
                          </span>
                          {!sh.revokedAt && (
                            <button
                              type="button"
                              onClick={() => void handleRevokeShare(sh.id)}
                              style={{ padding: '2px 8px', borderRadius: 6, border: '1px solid var(--line)', background: 'transparent', color: '#e58a8a', fontSize: 11.5, cursor: 'pointer' }}
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
