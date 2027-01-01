import 'server-only'
import { randomUUID } from 'node:crypto'
import { dataSource } from './source'
import { createServerSupabase } from '@/lib/supabase/server'
import { getViewer, canUseCodex } from './community'
import { upsertBosEntry } from './bos'
import { getSkySnapshot } from '@/lib/community/sky'
import { isValidIntentionKey } from '@/lib/community/sanctuary/compendium-picker'
import {
  getWorkingFormatMeta,
  isValidKeeperGuildId,
  isValidProjectKind,
  isValidProjectStatus,
  isValidWorkingFormat,
  isValidWorkingStatus,
  sanitizeChecklist,
  sanitizeSteps,
  sanitizeWorkingLayout,
  type ChecklistItem,
  type ProjectItemKind,
  type ProjectShareTier,
  type SanctuaryProjectItemRecord,
  type SanctuaryProjectKind,
  type SanctuaryProjectRecord,
  type SanctuaryProjectShareRecord,
  type SanctuaryProjectStatus,
  type WorkingFormat,
  type WorkingTableLayout,
  type WorkingTableRecord,
  type WorkingTableStatus,
  type WorkingTableStep,
} from '@/lib/community/sanctuary/working-table'

interface DemoStage4BState {
  projects: SanctuaryProjectRecord[]
  items: SanctuaryProjectItemRecord[]
  workingTables: WorkingTableRecord[]
  shares: SanctuaryProjectShareRecord[]
}

const g = globalThis as unknown as { __pdSanctuaryStage4B?: DemoStage4BState }

function demoState(): DemoStage4BState {
  if (!g.__pdSanctuaryStage4B) {
    const now = new Date().toISOString()
    const folderId = 'demo-folder-yule'
    const proj1Id = 'demo-proj-solstice-hearth'
    const proj2Id = 'demo-proj-herbal-study'
    const wt1Id = 'demo-wt-hearth-protection'
    const wt2Id = 'demo-wt-altar-template'

    g.__pdSanctuaryStage4B = {
      projects: [
        {
          id: folderId,
          parentId: null,
          kind: 'folder',
          title: 'Winter Solstice & Yule',
          status: 'in_progress',
          guildId: 'guild--herbalist-guild',
          notes: 'Seasonal notes, candle recipes, and evergreens for the longest night.',
          checklist: [],
          bosEntryId: null,
          archived: false,
          sortOrder: 0,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: proj1Id,
          parentId: folderId,
          kind: 'project',
          title: 'Solstice Hearth Blessing',
          status: 'ready',
          guildId: 'guild--herbalist-guild',
          notes: 'Simmer pot & beeswax candle working for warmth, peace, and protection through winter.',
          checklist: [
            { id: 'c1', text: 'Gather rosemary, cedar sprigs, and dried orange peel', done: true },
            { id: 'c2', text: 'Prepare heat-safe beeswax taper holder', done: true },
            { id: 'c3', text: 'Write hearth blessing words on Working Table', done: false },
          ],
          bosEntryId: null,
          archived: false,
          sortOrder: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: proj2Id,
          parentId: null,
          kind: 'research',
          title: 'Michigan Winter Foraging & Folklore',
          status: 'in_progress',
          guildId: 'guild--forager-guild',
          notes: 'Comparing local pine needle tea safety notes and traditional winter folklore.',
          checklist: [
            { id: 'c4', text: 'Cross-check evergreen look-alikes in Compendium', done: true },
            { id: 'c5', text: 'Attach field journal sketches', done: false },
          ],
          bosEntryId: null,
          archived: false,
          sortOrder: 2,
          createdAt: now,
          updatedAt: now,
        },
      ],
      workingTables: [
        {
          id: wt1Id,
          projectId: proj1Id,
          title: 'Solstice Hearth Protection Candle',
          intentionKey: 'protection',
          customIntention: null,
          workingFormat: 'candle_working',
          status: 'saved',
          layout: {
            v: 1,
            zones_hidden: [],
            items: [
              {
                id: 'item-rosemary',
                zone: 'herbs',
                kind: 'compendium',
                keeperId: 'plant--rosemary',
                name: 'Rosemary',
                category: 'plants',
                evidence: 'Matched: Protection',
                toxic: false,
                href: '/community/search?q=Rosemary',
              },
              {
                id: 'item-obsidian',
                zone: 'crystals',
                kind: 'compendium',
                keeperId: 'crystal--black-obsidian',
                name: 'Black Obsidian',
                category: 'crystals',
                evidence: 'Matched: Protection',
                toxic: false,
                href: '/community/search?q=Black+Obsidian',
              },
              {
                id: 'item-candle',
                zone: 'candles',
                kind: 'custom',
                name: 'Gold Beeswax Taper',
                colorHex: '#c6a15b',
                note: 'Set in brass holder on the hearth.',
              },
            ],
          },
          notes: 'Keep dried rosemary beside the holder rather than on the wick.',
          steps: [
            { id: 's1', text: 'Clear the hearth and place the brass candle holder.', done: true },
            { id: 's2', text: 'Arrange rosemary and obsidian around the base.', done: false },
            { id: 's3', text: 'Light the taper and speak the hearth blessing.', done: false },
          ],
          spokenWords: 'Warmth to this threshold, peace to this roof, quiet strength through the turning of the year.',
          spokenWordsUploadId: null,
          timingNote: 'Winter Solstice dusk · Waxing Moon',
          plannedFor: null,
          isTemplate: false,
          templateSourceId: null,
          performedAt: null,
          reflectionNotes: null,
          archivedEntryId: null,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: wt2Id,
          projectId: null,
          title: 'Simple Quiet Altar Reset (Template)',
          intentionKey: 'peace',
          customIntention: null,
          workingFormat: 'altar_ritual',
          status: 'saved',
          layout: { v: 1, zones_hidden: [], items: [] },
          notes: 'Reusable starter template for a ten-minute Sunday evening reset.',
          steps: [
            { id: 't1', text: 'Dust the altar cloth and refresh water bowl.', done: false },
            { id: 't2', text: 'Light one candle and sit for five slow breaths.', done: false },
          ],
          spokenWords: null,
          spokenWordsUploadId: null,
          timingNote: 'Any quiet evening',
          plannedFor: null,
          isTemplate: true,
          templateSourceId: null,
          performedAt: null,
          reflectionNotes: null,
          archivedEntryId: null,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
        },
      ],
      items: [
        {
          id: 'demo-item-1',
          projectId: proj1Id,
          itemKind: 'working_table',
          workingTableId: wt1Id,
          keeperId: null,
          dossierId: null,
          uploadId: null,
          bosEntryId: null,
          label: 'Solstice Hearth Protection Candle',
          url: null,
          body: null,
          sortOrder: 0,
          createdAt: now,
        },
        {
          id: 'demo-item-2',
          projectId: proj1Id,
          itemKind: 'codex',
          workingTableId: null,
          keeperId: 'plant--rosemary',
          dossierId: null,
          uploadId: null,
          bosEntryId: null,
          label: 'Rosemary',
          url: null,
          body: null,
          sortOrder: 1,
          createdAt: now,
        },
        {
          id: 'demo-item-3',
          projectId: proj2Id,
          itemKind: 'note',
          workingTableId: null,
          keeperId: null,
          dossierId: null,
          uploadId: null,
          bosEntryId: null,
          label: 'Safety reminder',
          url: null,
          body: 'Always distinguish Eastern White Pine (5 needles per bundle) from toxic yew (flat needles, red arils).',
          sortOrder: 0,
          createdAt: now,
        },
      ],
      shares: [],
    }
  }
  return g.__pdSanctuaryStage4B
}

function mapProjectRow(r: Record<string, unknown>): SanctuaryProjectRecord {
  return {
    id: String(r.id),
    parentId: typeof r.parent_id === 'string' ? r.parent_id : null,
    kind: isValidProjectKind(r.kind) ? r.kind : 'project',
    title: typeof r.title === 'string' ? r.title : 'Untitled Project',
    status: isValidProjectStatus(r.status) ? r.status : 'idea',
    guildId: typeof r.guild_id === 'string' ? r.guild_id : null,
    notes: typeof r.notes === 'string' ? r.notes : '',
    checklist: sanitizeChecklist(r.checklist),
    bosEntryId: typeof r.bos_entry_id === 'string' ? r.bos_entry_id : null,
    archived: Boolean(r.archived),
    sortOrder: Number(r.sort_order ?? 0),
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
  }
}

function mapWorkingTableRow(r: Record<string, unknown>): WorkingTableRecord {
  return {
    id: String(r.id),
    projectId: typeof r.project_id === 'string' ? r.project_id : null,
    title: typeof r.title === 'string' ? r.title : 'Untitled Working Table',
    intentionKey: typeof r.intention_key === 'string' ? r.intention_key : null,
    customIntention: typeof r.custom_intention === 'string' ? r.custom_intention : null,
    workingFormat: isValidWorkingFormat(r.working_format) ? r.working_format : 'freeform',
    status: isValidWorkingStatus(r.status) ? r.status : 'draft',
    layout: sanitizeWorkingLayout(r.layout),
    notes: typeof r.notes === 'string' ? r.notes : '',
    steps: sanitizeSteps(r.steps),
    spokenWords: typeof r.spoken_words === 'string' ? r.spoken_words : null,
    spokenWordsUploadId: typeof r.spoken_words_upload_id === 'string' ? r.spoken_words_upload_id : null,
    timingNote: typeof r.timing_note === 'string' ? r.timing_note : null,
    plannedFor: typeof r.planned_for === 'string' ? r.planned_for : null,
    isTemplate: Boolean(r.is_template),
    templateSourceId: typeof r.template_source_id === 'string' ? r.template_source_id : null,
    performedAt: typeof r.performed_at === 'string' ? r.performed_at : null,
    reflectionNotes: typeof r.reflection_notes === 'string' ? r.reflection_notes : null,
    archivedEntryId: typeof r.archived_entry_id === 'string' ? r.archived_entry_id : null,
    archivedAt: typeof r.archived_at === 'string' ? r.archived_at : null,
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
  }
}

function mapItemRow(r: Record<string, unknown>): SanctuaryProjectItemRecord {
  return {
    id: String(r.id),
    projectId: String(r.project_id),
    itemKind: String(r.item_kind) as ProjectItemKind,
    workingTableId: typeof r.working_table_id === 'string' ? r.working_table_id : null,
    keeperId: typeof r.keeper_id === 'string' ? r.keeper_id : null,
    dossierId: typeof r.dossier_id === 'string' ? r.dossier_id : null,
    uploadId: typeof r.upload_id === 'string' ? r.upload_id : null,
    bosEntryId: typeof r.bos_entry_id === 'string' ? r.bos_entry_id : null,
    label: typeof r.label === 'string' ? r.label : null,
    url: typeof r.url === 'string' ? r.url : null,
    body: typeof r.body === 'string' ? r.body : null,
    sortOrder: Number(r.sort_order ?? 0),
    createdAt: String(r.created_at ?? ''),
  }
}

function mapShareRow(r: Record<string, unknown>): SanctuaryProjectShareRecord {
  return {
    id: String(r.id),
    projectId: typeof r.project_id === 'string' ? r.project_id : null,
    tier: String(r.tier) as ProjectShareTier,
    guildId: typeof r.guild_id === 'string' ? r.guild_id : null,
    snapshot: (r.snapshot && typeof r.snapshot === 'object' ? r.snapshot : {}) as Record<string, unknown>,
    contributionId: typeof r.contribution_id === 'string' ? r.contribution_id : null,
    ezineSubmissionId: typeof r.ezine_submission_id === 'string' ? r.ezine_submission_id : null,
    createdAt: String(r.created_at ?? ''),
    revokedAt: typeof r.revoked_at === 'string' ? r.revoked_at : null,
  }
}

// ============================================================================
// WORKING TABLES
// ============================================================================

export async function listWorkingTables(): Promise<WorkingTableRecord[]> {
  const v = await getViewer()
  if (!canUseCodex(v)) return []
  if (dataSource() === 'mock') {
    return [...demoState().workingTables].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }
  const sb = await createServerSupabase()
  if (!sb) return []
  const { data } = await sb
    .from('sanctuary_working_tables')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(200)
  return (data ?? []).map(r => mapWorkingTableRow(r as Record<string, unknown>))
}

export async function getWorkingTable(id: string): Promise<WorkingTableRecord | null> {
  const v = await getViewer()
  if (!canUseCodex(v)) return null
  if (dataSource() === 'mock') {
    return demoState().workingTables.find(t => t.id === id) ?? null
  }
  const sb = await createServerSupabase()
  if (!sb) return null
  const { data } = await sb.from('sanctuary_working_tables').select('*').eq('id', id).maybeSingle()
  return data ? mapWorkingTableRow(data as Record<string, unknown>) : null
}

export interface WorkingTableInput {
  title?: string
  projectId?: string | null
  intentionKey?: string | null
  customIntention?: string | null
  workingFormat?: WorkingFormat
  status?: WorkingTableStatus
  layout?: WorkingTableLayout
  notes?: string
  steps?: WorkingTableStep[]
  spokenWords?: string | null
  timingNote?: string | null
  plannedFor?: string | null
  isTemplate?: boolean
  templateSourceId?: string | null
  performedAt?: string | null
  reflectionNotes?: string | null
}

export async function createWorkingTable(
  input: WorkingTableInput
): Promise<{ ok: true; table: WorkingTableRecord } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Unauthorized' }

  const title = (input.title?.trim() || 'Untitled Working Table').slice(0, 120)
  const workingFormat: WorkingFormat = isValidWorkingFormat(input.workingFormat) ? input.workingFormat : 'freeform'
  const isTemplate = Boolean(input.isTemplate)
  let status: WorkingTableStatus = isValidWorkingStatus(input.status) ? input.status : 'draft'
  if (isTemplate && status === 'completed') status = 'saved'

  const intentionKey =
    input.intentionKey && isValidIntentionKey(input.intentionKey) ? input.intentionKey : null
  const customIntention = input.customIntention?.trim() ? input.customIntention.trim().slice(0, 200) : null
  const layout = sanitizeWorkingLayout(input.layout)
  const steps = sanitizeSteps(input.steps)
  const notes = (input.notes ?? '').slice(0, 100000)
  const spokenWords = input.spokenWords?.trim() ? input.spokenWords.trim().slice(0, 20000) : null
  const timingNote = input.timingNote?.trim() ? input.timingNote.trim().slice(0, 500) : null
  const reflectionNotes = input.reflectionNotes?.trim() ? input.reflectionNotes.trim().slice(0, 20000) : null

  if (dataSource() === 'mock') {
    const now = new Date().toISOString()
    const rec: WorkingTableRecord = {
      id: randomUUID(),
      projectId: input.projectId ?? null,
      title,
      intentionKey,
      customIntention,
      workingFormat,
      status,
      layout,
      notes,
      steps,
      spokenWords,
      spokenWordsUploadId: null,
      timingNote,
      plannedFor: input.plannedFor ?? null,
      isTemplate,
      templateSourceId: input.templateSourceId ?? null,
      performedAt: input.performedAt ?? null,
      reflectionNotes,
      archivedEntryId: null,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    demoState().workingTables.unshift(rec)
    return { ok: true, table: rec }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }

  const { count } = await sb.from('sanctuary_working_tables').select('id', { count: 'exact', head: true })
  if ((count ?? 0) >= 200) {
    return { ok: false, message: 'You have reached the 200 Working Table limit. Archive or delete an older table first.' }
  }

  const { data, error } = await sb
    .from('sanctuary_working_tables')
    .insert({
      project_id: input.projectId ?? null,
      title,
      intention_key: intentionKey,
      custom_intention: customIntention,
      working_format: workingFormat,
      status,
      layout,
      notes,
      steps,
      spoken_words: spokenWords,
      timing_note: timingNote,
      planned_for: input.plannedFor ?? null,
      is_template: isTemplate,
      template_source_id: input.templateSourceId ?? null,
      performed_at: input.performedAt ?? null,
      reflection_notes: reflectionNotes,
    })
    .select('*')
    .single()

  if (error || !data) {
    return { ok: false, message: error?.message || 'Could not create Working Table.' }
  }
  return { ok: true, table: mapWorkingTableRow(data as Record<string, unknown>) }
}

export async function updateWorkingTable(
  id: string,
  patch: WorkingTableInput
): Promise<{ ok: true; table: WorkingTableRecord } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Unauthorized' }

  const existing = await getWorkingTable(id)
  if (!existing) return { ok: false, message: 'We couldn’t find that Working Table. Please go back and try again.' }

  const nextIsTemplate = patch.isTemplate !== undefined ? Boolean(patch.isTemplate) : existing.isTemplate
  let nextStatus: WorkingTableStatus =
    patch.status !== undefined && isValidWorkingStatus(patch.status) ? patch.status : existing.status
  if (nextIsTemplate && nextStatus === 'completed') nextStatus = 'saved'

  const next: WorkingTableRecord = {
    ...existing,
    projectId: patch.projectId !== undefined ? patch.projectId : existing.projectId,
    title: patch.title !== undefined ? (patch.title.trim() || 'Untitled Working Table').slice(0, 120) : existing.title,
    intentionKey:
      patch.intentionKey !== undefined
        ? patch.intentionKey && isValidIntentionKey(patch.intentionKey)
          ? patch.intentionKey
          : null
        : existing.intentionKey,
    customIntention:
      patch.customIntention !== undefined
        ? patch.customIntention?.trim()
          ? patch.customIntention.trim().slice(0, 200)
          : null
        : existing.customIntention,
    workingFormat:
      patch.workingFormat !== undefined && isValidWorkingFormat(patch.workingFormat)
        ? patch.workingFormat
        : existing.workingFormat,
    status: nextStatus,
    layout: patch.layout !== undefined ? sanitizeWorkingLayout(patch.layout) : existing.layout,
    notes: patch.notes !== undefined ? patch.notes.slice(0, 100000) : existing.notes,
    steps: patch.steps !== undefined ? sanitizeSteps(patch.steps) : existing.steps,
    spokenWords:
      patch.spokenWords !== undefined
        ? patch.spokenWords?.trim()
          ? patch.spokenWords.trim().slice(0, 20000)
          : null
        : existing.spokenWords,
    timingNote:
      patch.timingNote !== undefined
        ? patch.timingNote?.trim()
          ? patch.timingNote.trim().slice(0, 500)
          : null
        : existing.timingNote,
    plannedFor: patch.plannedFor !== undefined ? patch.plannedFor : existing.plannedFor,
    isTemplate: nextIsTemplate,
    performedAt: patch.performedAt !== undefined ? patch.performedAt : existing.performedAt,
    reflectionNotes:
      patch.reflectionNotes !== undefined
        ? patch.reflectionNotes?.trim()
          ? patch.reflectionNotes.trim().slice(0, 20000)
          : null
        : existing.reflectionNotes,
    updatedAt: new Date().toISOString(),
  }

  if (dataSource() === 'mock') {
    const idx = demoState().workingTables.findIndex(t => t.id === id)
    if (idx >= 0) demoState().workingTables[idx] = next
    return { ok: true, table: next }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }

  const { data, error } = await sb
    .from('sanctuary_working_tables')
    .update({
      project_id: next.projectId,
      title: next.title,
      intention_key: next.intentionKey,
      custom_intention: next.customIntention,
      working_format: next.workingFormat,
      status: next.status,
      layout: next.layout,
      notes: next.notes,
      steps: next.steps,
      spoken_words: next.spokenWords,
      timing_note: next.timingNote,
      planned_for: next.plannedFor,
      is_template: next.isTemplate,
      performed_at: next.performedAt,
      reflection_notes: next.reflectionNotes,
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error || !data) {
    return { ok: false, message: error?.message || 'Could not update Working Table.' }
  }
  return { ok: true, table: mapWorkingTableRow(data as Record<string, unknown>) }
}

export async function deleteWorkingTable(id: string): Promise<{ ok: boolean; message?: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Unauthorized' }

  if (dataSource() === 'mock') {
    demoState().workingTables = demoState().workingTables.filter(t => t.id !== id)
    demoState().items = demoState().items.filter(it => it.workingTableId !== id)
    return { ok: true }
  }
  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('sanctuary_working_tables').delete().eq('id', id)
  return error ? { ok: false, message: error.message } : { ok: true }
}

export async function duplicateWorkingTable(
  id: string,
  opts?: { fromTemplate?: boolean }
): Promise<{ ok: true; table: WorkingTableRecord } | { ok: false; message: string }> {
  const src = await getWorkingTable(id)
  if (!src) return { ok: false, message: 'We couldn’t find that Working Table. Please go back and try again.' }
  return createWorkingTable({
    title: opts?.fromTemplate ? src.title.replace(/\s*\(Template\)$/i, '') : `${src.title} (Copy)`,
    projectId: opts?.fromTemplate ? null : src.projectId,
    intentionKey: src.intentionKey,
    customIntention: src.customIntention,
    workingFormat: src.workingFormat,
    status: 'draft',
    layout: src.layout,
    notes: src.notes,
    steps: src.steps.map(s => ({ ...s, done: false })),
    spokenWords: src.spokenWords,
    timingNote: src.timingNote,
    isTemplate: false,
    templateSourceId: opts?.fromTemplate ? src.id : src.templateSourceId,
  })
}

export async function saveWorkingTableToBos(
  id: string,
  opts: { mode: 'log_completed' | 'archive'; performedAt?: string; reflectionNotes?: string }
): Promise<{ ok: true; bosEntryId: string; table: WorkingTableRecord } | { ok: false; message: string }> {
  const wt = await getWorkingTable(id)
  if (!wt) return { ok: false, message: 'We couldn’t find that Working Table. Please go back and try again.' }

  const fmt = getWorkingFormatMeta(wt.workingFormat)
  const sky = getSkySnapshot()
  const lines: string[] = []
  lines.push(`**Format:** ${fmt.name}`)
  if (wt.intentionKey || wt.customIntention) {
    lines.push(`**Intention:** ${wt.customIntention || wt.intentionKey}`)
  }
  if (wt.timingNote) lines.push(`**Timing & Sky:** ${wt.timingNote}`)
  if (opts.mode === 'log_completed') {
    const perf = opts.performedAt || new Date().toISOString()
    lines.push(`**Performed:** ${perf.slice(0, 10)}`)
  }
  lines.push('')

  if (wt.layout.items.length > 0) {
    lines.push('### Correspondences & Objects')
    for (const item of wt.layout.items) {
      const warn = item.toxic ? ' *(Toxic · do not ingest)*' : ''
      const note = item.note ? ` — ${item.note}` : ''
      lines.push(`- **${item.name}** (${item.zone})${warn}${note}`)
    }
    lines.push('')
  }

  if (wt.spokenWords) {
    lines.push('### Spoken Words / Affirmation')
    lines.push(wt.spokenWords)
    lines.push('')
  }

  if (wt.steps.length > 0) {
    lines.push('### Steps')
    for (const s of wt.steps) {
      lines.push(`- [${s.done ? 'x' : ' '}] ${s.text}`)
    }
    lines.push('')
  }

  if (wt.notes) {
    lines.push('### Notes')
    lines.push(wt.notes)
    lines.push('')
  }

  const reflection = opts.reflectionNotes?.trim() || wt.reflectionNotes?.trim()
  if (reflection) {
    lines.push('### Later Reflection')
    lines.push(reflection)
  }

  const bosRes = await upsertBosEntry({
    title: wt.title,
    body: lines.join('\n'),
    entryType: 'ritual',
    bodyFormat: 'markdown',
    moonPhase: sky.moon.phase,
    moonIllumination: sky.moon.illuminationPct,
    entryDate: (opts.performedAt || new Date().toISOString()).slice(0, 10),
    tagsRaw: ['working-table', wt.workingFormat, wt.intentionKey].filter(Boolean).join(', '),
    linkedEntryIds: wt.layout.items
      .map(i => i.keeperId)
      .filter((x): x is string => Boolean(x)),
  })

  if (!bosRes.ok) {
    return { ok: false, message: bosRes.message || 'Could not save to Book of Shadows.' }
  }

  const now = new Date().toISOString()
  const nextStatus: WorkingTableStatus =
    wt.isTemplate ? 'saved' : opts.mode === 'log_completed' ? 'completed' : 'archived'

  if (dataSource() === 'mock') {
    const idx = demoState().workingTables.findIndex(t => t.id === id)
    if (idx >= 0) {
      demoState().workingTables[idx] = {
        ...demoState().workingTables[idx],
        status: nextStatus,
        performedAt: opts.mode === 'log_completed' ? opts.performedAt || now : wt.performedAt,
        reflectionNotes: reflection ?? wt.reflectionNotes,
        archivedEntryId: bosRes.id,
        archivedAt: now,
        updatedAt: now,
      }
      return { ok: true, bosEntryId: bosRes.id, table: demoState().workingTables[idx] }
    }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { data, error } = await sb
    .from('sanctuary_working_tables')
    .update({
      status: nextStatus,
      performed_at: opts.mode === 'log_completed' ? opts.performedAt || now : wt.performedAt,
      reflection_notes: reflection ?? wt.reflectionNotes,
      archived_entry_id: bosRes.id,
      archived_at: now,
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error || !data) {
    return { ok: false, message: error?.message || 'We saved your work to your Book of Shadows, but couldn’t update your Working Table. Please try again.' }
  }
  return { ok: true, bosEntryId: bosRes.id, table: mapWorkingTableRow(data as Record<string, unknown>) }
}

// ============================================================================
// PROJECTS & RESEARCH STORAGE
// ============================================================================

export async function listSanctuaryProjects(): Promise<{
  projects: SanctuaryProjectRecord[]
  itemsByProject: Record<string, SanctuaryProjectItemRecord[]>
  sharesByProject: Record<string, SanctuaryProjectShareRecord[]>
}> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { projects: [], itemsByProject: {}, sharesByProject: {} }

  if (dataSource() === 'mock') {
    const st = demoState()
    const itemsByProject: Record<string, SanctuaryProjectItemRecord[]> = {}
    for (const it of st.items) {
      if (!itemsByProject[it.projectId]) itemsByProject[it.projectId] = []
      itemsByProject[it.projectId].push(it)
    }
    for (const list of Object.values(itemsByProject)) list.sort((a, b) => a.sortOrder - b.sortOrder)

    const sharesByProject: Record<string, SanctuaryProjectShareRecord[]> = {}
    for (const sh of st.shares) {
      if (!sh.projectId) continue
      if (!sharesByProject[sh.projectId]) sharesByProject[sh.projectId] = []
      sharesByProject[sh.projectId].push(sh)
    }

    const projects = st.projects
      .map(p => ({ ...p, itemCount: (itemsByProject[p.id] ?? []).length }))
      .sort((a, b) => Number(a.archived) - Number(b.archived) || b.updatedAt.localeCompare(a.updatedAt))

    return { projects, itemsByProject, sharesByProject }
  }

  const sb = await createServerSupabase()
  if (!sb) return { projects: [], itemsByProject: {}, sharesByProject: {} }

  const [projRes, itemRes, shareRes] = await Promise.all([
    sb.from('sanctuary_projects').select('*').order('archived', { ascending: true }).order('updated_at', { ascending: false }).limit(200),
    sb.from('sanctuary_project_items').select('*').order('sort_order', { ascending: true }),
    sb.from('sanctuary_project_shares').select('*').order('created_at', { ascending: false }),
  ])

  const itemsByProject: Record<string, SanctuaryProjectItemRecord[]> = {}
  for (const row of itemRes.data ?? []) {
    const it = mapItemRow(row as Record<string, unknown>)
    if (!itemsByProject[it.projectId]) itemsByProject[it.projectId] = []
    itemsByProject[it.projectId].push(it)
  }

  const sharesByProject: Record<string, SanctuaryProjectShareRecord[]> = {}
  for (const row of shareRes.data ?? []) {
    const sh = mapShareRow(row as Record<string, unknown>)
    if (!sh.projectId) continue
    if (!sharesByProject[sh.projectId]) sharesByProject[sh.projectId] = []
    sharesByProject[sh.projectId].push(sh)
  }

  const projects = (projRes.data ?? []).map(row => {
    const p = mapProjectRow(row as Record<string, unknown>)
    return { ...p, itemCount: (itemsByProject[p.id] ?? []).length }
  })

  return { projects, itemsByProject, sharesByProject }
}

export async function getSanctuaryProject(id: string): Promise<{
  project: SanctuaryProjectRecord
  items: SanctuaryProjectItemRecord[]
  shares: SanctuaryProjectShareRecord[]
} | null> {
  const { projects, itemsByProject, sharesByProject } = await listSanctuaryProjects()
  const project = projects.find(p => p.id === id)
  if (!project) return null
  return {
    project,
    items: itemsByProject[id] ?? [],
    shares: sharesByProject[id] ?? [],
  }
}

export interface ProjectInput {
  title?: string
  kind?: SanctuaryProjectKind
  status?: SanctuaryProjectStatus
  parentId?: string | null
  guildId?: string | null
  notes?: string
  checklist?: ChecklistItem[]
  archived?: boolean
  sortOrder?: number
}

export async function createSanctuaryProject(
  input: ProjectInput
): Promise<{ ok: true; project: SanctuaryProjectRecord } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Unauthorized' }

  const title = (input.title?.trim() || 'Untitled Project').slice(0, 120)
  const kind: SanctuaryProjectKind = isValidProjectKind(input.kind) ? input.kind : 'project'
  const status: SanctuaryProjectStatus = isValidProjectStatus(input.status) ? input.status : 'idea'
  const guildId = input.guildId && isValidKeeperGuildId(input.guildId) ? input.guildId : null
  const parentId = kind === 'folder' ? null : input.parentId || null
  const notes = (input.notes ?? '').slice(0, 100000)
  const checklist = sanitizeChecklist(input.checklist)

  if (dataSource() === 'mock') {
    const now = new Date().toISOString()
    const proj: SanctuaryProjectRecord = {
      id: randomUUID(),
      parentId,
      kind,
      title,
      status,
      guildId,
      notes,
      checklist,
      bosEntryId: null,
      archived: false,
      sortOrder: demoState().projects.length,
      createdAt: now,
      updatedAt: now,
      itemCount: 0,
    }
    demoState().projects.unshift(proj)
    return { ok: true, project: proj }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }

  const { count } = await sb.from('sanctuary_projects').select('id', { count: 'exact', head: true })
  if ((count ?? 0) >= 200) {
    return { ok: false, message: 'You have reached the 200 project/folder limit.' }
  }

  const { data, error } = await sb
    .from('sanctuary_projects')
    .insert({
      parent_id: parentId,
      kind,
      title,
      status,
      guild_id: guildId,
      notes,
      checklist,
      archived: Boolean(input.archived),
      sort_order: Number(input.sortOrder ?? 0),
    })
    .select('*')
    .single()

  if (error || !data) {
    return { ok: false, message: error?.message || 'Could not create project.' }
  }
  return { ok: true, project: { ...mapProjectRow(data as Record<string, unknown>), itemCount: 0 } }
}

export async function updateSanctuaryProject(
  id: string,
  patch: ProjectInput
): Promise<{ ok: true; project: SanctuaryProjectRecord } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Unauthorized' }

  const cur = await getSanctuaryProject(id)
  if (!cur) return { ok: false, message: 'We couldn’t find that project. Please go back and try again.' }

  const nextKind: SanctuaryProjectKind =
    patch.kind !== undefined && isValidProjectKind(patch.kind) ? patch.kind : cur.project.kind
  const nextParentId =
    nextKind === 'folder'
      ? null
      : patch.parentId !== undefined
        ? patch.parentId || null
        : cur.project.parentId
  const nextGuildId =
    patch.guildId !== undefined
      ? patch.guildId && isValidKeeperGuildId(patch.guildId)
        ? patch.guildId
        : null
      : cur.project.guildId

  const next: SanctuaryProjectRecord = {
    ...cur.project,
    kind: nextKind,
    parentId: nextParentId,
    title: patch.title !== undefined ? (patch.title.trim() || 'Untitled Project').slice(0, 120) : cur.project.title,
    status: patch.status !== undefined && isValidProjectStatus(patch.status) ? patch.status : cur.project.status,
    guildId: nextGuildId,
    notes: patch.notes !== undefined ? patch.notes.slice(0, 100000) : cur.project.notes,
    checklist: patch.checklist !== undefined ? sanitizeChecklist(patch.checklist) : cur.project.checklist,
    archived: patch.archived !== undefined ? Boolean(patch.archived) : cur.project.archived,
    sortOrder: patch.sortOrder !== undefined ? Number(patch.sortOrder) : cur.project.sortOrder,
    updatedAt: new Date().toISOString(),
  }

  if (dataSource() === 'mock') {
    const idx = demoState().projects.findIndex(p => p.id === id)
    if (idx >= 0) demoState().projects[idx] = next
    return { ok: true, project: next }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }

  const { data, error } = await sb
    .from('sanctuary_projects')
    .update({
      parent_id: next.parentId,
      kind: next.kind,
      title: next.title,
      status: next.status,
      guild_id: next.guildId,
      notes: next.notes,
      checklist: next.checklist,
      archived: next.archived,
      sort_order: next.sortOrder,
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error || !data) return { ok: false, message: error?.message || 'Could not update project.' }
  return { ok: true, project: { ...mapProjectRow(data as Record<string, unknown>), itemCount: cur.items.length } }
}

export async function deleteSanctuaryProject(id: string): Promise<{ ok: boolean; message?: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Unauthorized' }

  if (dataSource() === 'mock') {
    demoState().projects = demoState().projects.filter(p => p.id !== id)
    demoState().items = demoState().items.filter(it => it.projectId !== id)
    return { ok: true }
  }
  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('sanctuary_projects').delete().eq('id', id)
  return error ? { ok: false, message: error.message } : { ok: true }
}

export interface AddProjectItemInput {
  itemKind: ProjectItemKind
  workingTableId?: string | null
  keeperId?: string | null
  dossierId?: string | null
  uploadId?: string | null
  bosEntryId?: string | null
  label?: string | null
  url?: string | null
  body?: string | null
}

export async function addProjectItem(
  projectId: string,
  input: AddProjectItemInput
): Promise<{ ok: true; item: SanctuaryProjectItemRecord } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Unauthorized' }

  const validKinds: ProjectItemKind[] = ['working_table', 'codex', 'dossier', 'upload', 'bos_entry', 'note', 'link']
  if (!validKinds.includes(input.itemKind)) {
    return { ok: false, message: 'Invalid item kind.' }
  }
  if (input.itemKind === 'link' && (!input.url || !/^https:\/\//.test(input.url))) {
    return { ok: false, message: 'Links must start with https://' }
  }
  if (input.itemKind === 'note' && !input.body?.trim()) {
    return { ok: false, message: 'Note text is required.' }
  }

  const label = input.label?.trim() ? input.label.trim().slice(0, 200) : null
  const body = input.body?.trim() ? input.body.trim().slice(0, 20000) : null
  const url = input.url?.trim() ? input.url.trim().slice(0, 2000) : null

  if (dataSource() === 'mock') {
    const existing = demoState().items.filter(it => it.projectId === projectId)
    if (input.itemKind === 'codex' && input.keeperId && existing.some(it => it.itemKind === 'codex' && it.keeperId === input.keeperId)) {
      return { ok: false, message: 'This Compendium entry is already attached to the project.' }
    }
    const item: SanctuaryProjectItemRecord = {
      id: randomUUID(),
      projectId,
      itemKind: input.itemKind,
      workingTableId: input.itemKind === 'working_table' ? input.workingTableId ?? null : null,
      keeperId: input.itemKind === 'codex' ? input.keeperId ?? null : null,
      dossierId: input.itemKind === 'dossier' ? input.dossierId ?? null : null,
      uploadId: input.itemKind === 'upload' ? input.uploadId ?? null : null,
      bosEntryId: input.itemKind === 'bos_entry' ? input.bosEntryId ?? null : null,
      label,
      url: input.itemKind === 'link' ? url : null,
      body: input.itemKind === 'note' ? body : null,
      sortOrder: existing.length,
      createdAt: new Date().toISOString(),
    }
    demoState().items.push(item)
    return { ok: true, item }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }

  const { count } = await sb
    .from('sanctuary_project_items')
    .select('id', { count: 'exact', head: true })
    .eq('project_id', projectId)

  const { data, error } = await sb
    .from('sanctuary_project_items')
    .insert({
      project_id: projectId,
      item_kind: input.itemKind,
      working_table_id: input.itemKind === 'working_table' ? input.workingTableId ?? null : null,
      keeper_id: input.itemKind === 'codex' ? input.keeperId ?? null : null,
      dossier_id: input.itemKind === 'dossier' ? input.dossierId ?? null : null,
      upload_id: input.itemKind === 'upload' ? input.uploadId ?? null : null,
      bos_entry_id: input.itemKind === 'bos_entry' ? input.bosEntryId ?? null : null,
      label,
      url: input.itemKind === 'link' ? url : null,
      body: input.itemKind === 'note' ? body : null,
      sort_order: count ?? 0,
    })
    .select('*')
    .single()

  if (error || !data) {
    return { ok: false, message: error?.message || 'Could not attach item.' }
  }
  return { ok: true, item: mapItemRow(data as Record<string, unknown>) }
}

export async function reorderProjectItems(
  projectId: string,
  orderedIds: string[]
): Promise<{ ok: boolean; message?: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Unauthorized' }

  if (dataSource() === 'mock') {
    const orderMap = new Map(orderedIds.map((id, i) => [id, i]))
    for (const it of demoState().items) {
      if (it.projectId === projectId && orderMap.has(it.id)) {
        it.sortOrder = orderMap.get(it.id)!
      }
    }
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }

  await Promise.all(
    orderedIds.slice(0, 200).map((itemId, idx) =>
      sb.from('sanctuary_project_items').update({ sort_order: idx }).eq('id', itemId).eq('project_id', projectId)
    )
  )
  return { ok: true }
}

export async function removeProjectItem(
  projectId: string,
  itemId: string
): Promise<{ ok: boolean; message?: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Unauthorized' }

  if (dataSource() === 'mock') {
    demoState().items = demoState().items.filter(it => !(it.id === itemId && it.projectId === projectId))
    return { ok: true }
  }
  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('sanctuary_project_items').delete().eq('id', itemId).eq('project_id', projectId)
  return error ? { ok: false, message: error.message } : { ok: true }
}

export async function copyProjectToBos(
  projectId: string,
  opts?: { markCompleted?: boolean }
): Promise<{ ok: true; bosEntryId: string } | { ok: false; message: string }> {
  const detail = await getSanctuaryProject(projectId)
  if (!detail) return { ok: false, message: 'We couldn’t find that project. Please go back and try again.' }
  const { project, items } = detail
  const sky = getSkySnapshot()

  const lines: string[] = []
  if (project.notes) {
    lines.push(project.notes)
    lines.push('')
  }
  if (project.checklist.length > 0) {
    lines.push('### Checklist')
    for (const c of project.checklist) {
      lines.push(`- [${c.done ? 'x' : ' '}] ${c.text}`)
    }
    lines.push('')
  }
  if (items.length > 0) {
    lines.push('### Attached Research & Items')
    for (const it of items) {
      if (it.itemKind === 'note') lines.push(`- **${it.label || 'Note'}:** ${it.body || ''}`)
      else if (it.itemKind === 'link') lines.push(`- [${it.label || it.url}](${it.url})`)
      else lines.push(`- ${it.label || it.keeperId || it.itemKind}`)
    }
  }

  const bosRes = await upsertBosEntry({
    title: project.title,
    body: lines.join('\n') || 'Saved from Sanctuary Projects.',
    entryType: 'study',
    bodyFormat: 'markdown',
    moonPhase: sky.moon.phase,
    moonIllumination: sky.moon.illuminationPct,
    tagsRaw: ['sanctuary-project', project.kind].join(', '),
    linkedEntryIds: items
      .filter(it => it.itemKind === 'codex' && it.keeperId)
      .map(it => it.keeperId as string),
    uploadIds: items
      .filter(it => it.itemKind === 'upload' && it.uploadId)
      .map(it => it.uploadId as string),
  })

  if (!bosRes.ok) return { ok: false, message: bosRes.message || 'Could not save to Book of Shadows.' }

  if (dataSource() === 'mock') {
    const idx = demoState().projects.findIndex(p => p.id === projectId)
    if (idx >= 0) {
      demoState().projects[idx] = {
        ...demoState().projects[idx],
        bosEntryId: bosRes.id,
        status: opts?.markCompleted ? 'completed' : demoState().projects[idx].status,
        updatedAt: new Date().toISOString(),
      }
    }
    return { ok: true, bosEntryId: bosRes.id }
  }

  const sb = await createServerSupabase()
  if (sb) {
    await sb
      .from('sanctuary_projects')
      .update({
        bos_entry_id: bosRes.id,
        ...(opts?.markCompleted ? { status: 'completed' } : {}),
      })
      .eq('id', projectId)
  }
  return { ok: true, bosEntryId: bosRes.id }
}

export async function createProjectShare(
  projectId: string,
  input: { tier: ProjectShareTier; guildId?: string | null }
): Promise<{ ok: true; share: SanctuaryProjectShareRecord } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Unauthorized' }

  const detail = await getSanctuaryProject(projectId)
  if (!detail) return { ok: false, message: 'We couldn’t find that project. Please go back and try again.' }

  const validTiers: ProjectShareTier[] = ['guild_submission', 'community_showcase', 'ezine_pitch']
  if (!validTiers.includes(input.tier)) return { ok: false, message: 'Invalid share tier.' }

  const guildId = input.guildId && isValidKeeperGuildId(input.guildId) ? input.guildId : detail.project.guildId
  if (input.tier === 'guild_submission' && !guildId) {
    return { ok: false, message: 'Choose a guild before submitting to a Guild Leader.' }
  }

  const snapshot = {
    title: detail.project.title,
    kind: detail.project.kind,
    status: detail.project.status,
    guildId: guildId ?? null,
    notes: detail.project.notes,
    checklist: detail.project.checklist,
    items: detail.items.map(it => ({
      itemKind: it.itemKind,
      label: it.label,
      keeperId: it.keeperId,
      url: it.url,
      body: it.body,
    })),
    sharedAt: new Date().toISOString(),
  }

  if (dataSource() === 'mock') {
    const share: SanctuaryProjectShareRecord = {
      id: randomUUID(),
      projectId,
      tier: input.tier,
      guildId: input.tier === 'guild_submission' ? guildId : guildId ?? null,
      snapshot,
      contributionId: null,
      ezineSubmissionId: null,
      createdAt: new Date().toISOString(),
      revokedAt: null,
    }
    demoState().shares.unshift(share)
    return { ok: true, share }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }

  const { data, error } = await sb
    .from('sanctuary_project_shares')
    .insert({
      project_id: projectId,
      tier: input.tier,
      guild_id: guildId ?? null,
      snapshot,
    })
    .select('*')
    .single()

  if (error || !data) return { ok: false, message: error?.message || 'Could not share project.' }
  return { ok: true, share: mapShareRow(data as Record<string, unknown>) }
}

export async function revokeProjectShare(
  projectId: string,
  shareId: string
): Promise<{ ok: boolean; message?: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Unauthorized' }

  const now = new Date().toISOString()
  if (dataSource() === 'mock') {
    const sh = demoState().shares.find(s => s.id === shareId && s.projectId === projectId)
    if (sh) sh.revokedAt = now
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb
    .from('sanctuary_project_shares')
    .update({ revoked_at: now })
    .eq('id', shareId)
    .eq('project_id', projectId)
  return error ? { ok: false, message: error.message } : { ok: true }
}
