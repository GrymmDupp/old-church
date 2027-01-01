import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import { mockStore, newId } from '@/lib/mock/store'
import { getSession } from '@/lib/auth/session'
import { checkAdmin } from './admin'
import {
  EZINE_BUCKET, EZINE_MAX_FILE_BYTES, ALLOWED_EXTENSIONS, ALLOWED_MIME,
  countWords, detroitDate, driveName, fileExtension, safeSegment,
  isArticleType, isGuild, isPieceType, isStage,
  type ArticleType, type EzineStage, type FileKind, type PieceType,
} from '@/lib/ezine/shared'
import { buildZip, type ZipEntry } from '@/lib/ezine/zip'

// COMMUNITY side only: Purple Door eZine contributor dashboard (migration 20261219140000).
// Never reads or writes wedding tables. All Supabase access goes through the signed-in user's
// session, so RLS decides what each person can see or change. Demo mode keeps everything in the
// per-process mock store with realistic sample pieces.

export type EzineIssue = {
  id: string; slug: string; title: string; monthsLabel: string | null; status: string; sortOrder: number
  softDeadline: string | null; hardDeadline: string | null
}

export type EzineSubmission = {
  id: string
  contributorId: string
  contributorEmail: string | null
  authorName: string | null
  penName: string | null
  guild: string
  issueId: string | null
  type: PieceType
  articleType: ArticleType | null
  title: string
  bodyText: string | null
  wordCount: number
  targetWordCount: number | null
  pitchSummary: string | null
  stage: EzineStage
  assignedEditorId: string | null
  assignedEditorName: string | null
  edit1At: string | null
  edit2At: string | null
  finalEditAt: string | null
  revisionRequested: boolean
  readyForPublish: boolean | null
  heldReason: string | null
  archiveReason: string | null
  originalityConfirmed: boolean
  driveName: string | null
  currentVersion: number
  createdAt: string
  updatedAt: string
  submittedAt: string | null
}

export type EzineFile = {
  id: string; submissionId: string; version: number; kind: FileKind; storagePath: string
  originalFilename: string | null; storedFilename: string; mimeType: string | null; sizeBytes: number | null
  caption: string | null; credit: string | null; uploadedAt: string
}

export type EzineNote = {
  id: string; submissionId: string; authorName: string | null; body: string
  visibility: 'internal' | 'contributor'; kind: 'note' | 'revision_request' | 'stage_change' | 'signoff'
  fromStage: string | null; toStage: string | null; createdAt: string
}

export type Actor =
  | { kind: 'demo' }
  | { kind: 'signed_out' }
  | { kind: 'denied'; role: string }
  | { kind: 'user'; userId: string; email: string | null; name: string | null; isAdmin: boolean; isEditor: boolean; guildScope: string[] | null }

/** Who is asking. Community members can contribute; designated editors and the owner can review. */
export async function getEzineActor(): Promise<Actor> {
  if (dataSource() === 'mock') return { kind: 'demo' }
  const s = await getSession()
  if (!s) return { kind: 'signed_out' }
  if (s.role === 'admin') return { kind: 'user', userId: s.userId, email: s.email, name: s.displayName, isAdmin: true, isEditor: true, guildScope: null }
  if (s.role !== 'community') return { kind: 'denied', role: s.role }
  const sb = createServerSupabase()!
  const { data } = await sb.from('ezine_roles').select('role, active, guild_scope').eq('user_id', s.userId).maybeSingle()
  const r = data as { role: string; active: boolean; guild_scope: string[] | null } | null
  const isEditor = !!r && r.role === 'editor' && r.active
  return { kind: 'user', userId: s.userId, email: s.email, name: s.displayName, isAdmin: false, isEditor, guildScope: isEditor ? r!.guild_scope : null }
}

export const canContribute = (a: Actor) => a.kind === 'demo' || (a.kind === 'user' && !a.isAdmin)
export const canReview = (a: Actor) => a.kind === 'demo' || (a.kind === 'user' && a.isEditor)

// ---------------------------------------------------------------- mapping
type SubRow = Record<string, unknown>
const S = (v: unknown) => (v == null ? null : String(v))
function subFromRow(r: SubRow): EzineSubmission {
  return {
    id: String(r.id), contributorId: String(r.contributor_id), contributorEmail: S(r.contributor_email),
    authorName: S(r.author_name), penName: S(r.pen_name), guild: String(r.guild), issueId: S(r.issue_id),
    type: r.type as PieceType, articleType: (r.article_type as ArticleType | null) ?? null, title: String(r.title),
    bodyText: S(r.body_text), wordCount: Number(r.word_count ?? 0), targetWordCount: r.target_word_count == null ? null : Number(r.target_word_count),
    pitchSummary: S(r.pitch_summary), stage: r.stage as EzineStage, assignedEditorId: S(r.assigned_editor_id),
    assignedEditorName: S(r.assigned_editor_name), edit1At: S(r.edit1_at), edit2At: S(r.edit2_at), finalEditAt: S(r.final_edit_at),
    revisionRequested: !!r.revision_requested, readyForPublish: r.ready_for_publish == null ? null : !!r.ready_for_publish,
    heldReason: S(r.held_reason), archiveReason: S(r.archive_reason), originalityConfirmed: !!r.originality_confirmed,
    driveName: S(r.drive_name), currentVersion: Number(r.current_version ?? 1),
    createdAt: String(r.created_at), updatedAt: String(r.updated_at), submittedAt: S(r.submitted_at),
  }
}
const SUB_COLS = 'id, contributor_id, contributor_email, author_name, pen_name, guild, issue_id, type, article_type, title, body_text, word_count, target_word_count, pitch_summary, stage, assigned_editor_id, assigned_editor_name, edit1_at, edit2_at, final_edit_at, revision_requested, ready_for_publish, held_reason, archive_reason, originality_confirmed, drive_name, current_version, created_at, updated_at, submitted_at'

function fileFromRow(r: SubRow): EzineFile {
  return {
    id: String(r.id), submissionId: String(r.submission_id), version: Number(r.version ?? 1), kind: r.kind as FileKind,
    storagePath: String(r.storage_path), originalFilename: S(r.original_filename), storedFilename: String(r.stored_filename),
    mimeType: S(r.mime_type), sizeBytes: r.size_bytes == null ? null : Number(r.size_bytes), caption: S(r.caption), credit: S(r.credit),
    uploadedAt: String(r.uploaded_at),
  }
}
const FILE_COLS = 'id, submission_id, version, kind, storage_path, original_filename, stored_filename, mime_type, size_bytes, caption, credit, uploaded_at'

function noteFromRow(r: SubRow): EzineNote {
  return {
    id: String(r.id), submissionId: String(r.submission_id), authorName: S(r.author_name), body: String(r.body ?? ''),
    visibility: r.visibility as EzineNote['visibility'], kind: r.kind as EzineNote['kind'],
    fromStage: S(r.from_stage), toStage: S(r.to_stage), createdAt: String(r.created_at),
  }
}
const NOTE_COLS = 'id, submission_id, author_name, body, visibility, kind, from_stage, to_stage, created_at'

// ---------------------------------------------------------------- demo store
const DEMO_USER = 'mock-community-user'
const DEMO_ISSUES: EzineIssue[] = [
  ['2026-01-spark-slumber', 'The Alchemy of Spark & Slumber', 'Jan–Feb 2026', 'published', 10],
  ['2026-03-bud-balance', 'The Alchemy of Bud & Balance', 'Mar–Apr 2026', 'published', 20],
  ['2026-05-flame-flourish', 'The Alchemy of Flame & Flourish', 'May–Jun 2026', 'published', 30],
  ['2026-07-harvest-hearth', 'The Alchemy of Harvest & Hearth', 'Jul–Aug 2026', 'published', 40],
  ['2026-09-shadow-soul', 'The Alchemy of Shadow & Soul', 'Sep–Oct 2026', 'published', 50],
  ['2026-samhain-crossroads', 'Samhain Edition: The Alchemy of the Crossroads', 'Special', 'published', 55],
  ['2026-11-stillness-stars', 'The Alchemy of Stillness & Stars', 'Nov–Dec 2026', 'editing', 60],
  ['2027-01-next-issue', 'Next issue (2027 theme to be set)', 'Jan–Feb 2027', 'open_for_submissions', 70],
].map(([slug, title, months, status, sort]) => ({
  id: 'issue-' + slug, slug: String(slug), title: String(title), monthsLabel: String(months), status: String(status),
  sortOrder: Number(sort), softDeadline: null, hardDeadline: null,
}))

type DemoState = { submissions: EzineSubmission[]; files: EzineFile[]; notes: EzineNote[]; blobs: Record<string, { bytes: Uint8Array; mime: string }> }

function demoSub(p: Partial<EzineSubmission> & { id: string; title: string; guild: string; stage: EzineStage }): EzineSubmission {
  const base: EzineSubmission = {
    contributorId: DEMO_USER, contributorEmail: 'demo@example.com', authorName: 'Demo Writer', penName: null, issueId: 'issue-2026-11-stillness-stars',
    type: 'article', articleType: 'feature', bodyText: null, wordCount: 0, targetWordCount: null, pitchSummary: null,
    assignedEditorId: null, assignedEditorName: null, edit1At: null, edit2At: null, finalEditAt: null, revisionRequested: false,
    readyForPublish: null, heldReason: null, archiveReason: null, originalityConfirmed: true, driveName: null, currentVersion: 1,
    createdAt: '2026-12-02T15:00:00Z', updatedAt: '2026-12-02T15:00:00Z', submittedAt: '2026-12-02T15:00:00Z',
    ...p,
  }
  base.wordCount = countWords(base.bodyText)
  base.driveName = driveName(detroitDate(new Date(base.submittedAt ?? base.createdAt)), base.authorName, base.penName, base.title)
  return base
}

function demo(): DemoState {
  const store = mockStore()
  if (!store.ezine) {
    const words = (n: number, seed: string) => Array.from({ length: n }, (_, i) => seed + ((i % 7) + 1)).join(' ')
    const submissions = [
      demoSub({ id: 'ez-demo-1', title: 'Winter Stars Over the Old Church', guild: 'Lore', stage: 'submitted', penName: 'Demo Dupp', bodyText: words(1350, 'star'), articleType: 'feature' }),
      demoSub({ id: 'ez-demo-2', title: 'Yule Herbal Tea Blends', guild: 'Herbalist', stage: 'in_review', authorName: 'Sample Herbalist', contributorId: 'mock-other-1', contributorEmail: 'herbalist@example.com', assignedEditorName: 'Sample Editor', articleType: 'department', bodyText: words(900, 'herb'), revisionRequested: true }),
      demoSub({ id: 'ez-demo-3', title: 'Candle Safety Quick Tips', guild: 'Special Features', stage: 'final_approved', authorName: 'Sample Writer', contributorId: 'mock-other-2', contributorEmail: 'writer@example.com', articleType: 'quick_tip', bodyText: words(420, 'candle'), readyForPublish: true, edit1At: '2026-12-08T15:00:00Z', finalEditAt: '2026-12-10T15:00:00Z' }),
      demoSub({ id: 'ez-demo-4', title: 'SolsticeAltarArt', guild: 'Artisan', stage: 'final_approved', type: 'artwork', articleType: null, authorName: 'Sample Artist', contributorId: 'mock-other-3', contributorEmail: 'artist@example.com' }),
      demoSub({ id: 'ez-demo-5', title: 'Moon Phases Puzzle', guild: 'Astrology', stage: 'held_future', type: 'puzzle', articleType: null, authorName: 'Sample Astrologer', contributorId: 'mock-other-4', heldReason: 'Moved to next edition', issueId: 'issue-2027-01-next-issue' }),
      demoSub({ id: 'ez-demo-6', title: 'Draft: Ancestor Notes', guild: 'Ancestor', stage: 'draft', originalityConfirmed: false, submittedAt: null, bodyText: words(120, 'ancestor') }),
      demoSub({ id: 'ez-demo-7', title: 'Harvest Kitchen Blessings', guild: 'Healers', stage: 'archived', authorName: 'Sample Healer', contributorId: 'mock-other-5', archiveReason: 'Unused this season', issueId: 'issue-2026-07-harvest-hearth' }),
    ]
    const enc = new TextEncoder()
    const files: EzineFile[] = []
    const blobs: DemoState['blobs'] = {}
    const addFile = (sub: EzineSubmission, kind: FileKind, ext: string, text: string, mime: string, original: string) => {
      const id = newId('ezf')
      const path = sub.contributorId + '/' + sub.id + '/' + id + '.' + ext
      files.push({ id, submissionId: sub.id, version: 1, kind, storagePath: path, originalFilename: original, storedFilename: sub.driveName + (kind === 'manuscript' ? '' : '_' + kind) + '.' + ext, mimeType: mime, sizeBytes: text.length, caption: null, credit: null, uploadedAt: sub.createdAt })
      blobs[path] = { bytes: enc.encode(text), mime }
    }
    addFile(submissions[1], 'manuscript', 'txt', 'Sample manuscript: Yule Herbal Tea Blends (demo).\n', 'text/plain', 'tea blends.docx')
    addFile(submissions[2], 'manuscript', 'txt', 'Sample manuscript: Candle Safety Quick Tips (demo).\n', 'text/plain', 'candles.docx')
    addFile(submissions[3], 'image', 'txt', 'Sample artwork placeholder (demo).\n', 'text/plain', 'SolsticeAltarArt.png')
    const notes: EzineNote[] = [
      { id: 'ezn-1', submissionId: 'ez-demo-2', authorName: 'Sample Editor', body: 'Lovely piece. Please add the source for the chamomile note and resend.', visibility: 'contributor', kind: 'revision_request', fromStage: null, toStage: null, createdAt: '2026-12-09T15:00:00Z' },
      { id: 'ezn-2', submissionId: 'ez-demo-2', authorName: 'Sample Editor', body: 'Internal: check guild spelling.', visibility: 'internal', kind: 'note', fromStage: null, toStage: null, createdAt: '2026-12-09T15:05:00Z' },
      { id: 'ezn-3', submissionId: 'ez-demo-1', authorName: 'Demo Writer', body: 'Stage: draft -> submitted', visibility: 'internal', kind: 'stage_change', fromStage: 'draft', toStage: 'submitted', createdAt: '2026-12-02T15:00:00Z' },
    ]
    store.ezine = { submissions, files, notes, blobs }
  }
  return store.ezine as DemoState
}

// ---------------------------------------------------------------- issues
export async function listIssues(): Promise<EzineIssue[]> {
  if (dataSource() === 'mock') return DEMO_ISSUES
  const { data } = await createServerSupabase()!
    .from('ezine_issues').select('id, slug, title, months_label, status, sort_order, soft_deadline, hard_deadline').order('sort_order')
  return ((data ?? []) as SubRow[]).map(r => ({
    id: String(r.id), slug: String(r.slug), title: String(r.title), monthsLabel: S(r.months_label), status: String(r.status),
    sortOrder: Number(r.sort_order ?? 0), softDeadline: S(r.soft_deadline), hardDeadline: S(r.hard_deadline),
  }))
}

export function defaultIssueId(issues: EzineIssue[]): string | null {
  return (issues.find(i => i.status === 'open_for_submissions') ?? issues.find(i => i.status === 'editing') ?? issues[issues.length - 1])?.id ?? null
}

// ---------------------------------------------------------------- contributor
export async function listMySubmissions(): Promise<EzineSubmission[]> {
  const a = await getEzineActor()
  if (a.kind === 'demo') return demo().submissions.filter(s => s.contributorId === DEMO_USER).sort((x, y) => y.updatedAt.localeCompare(x.updatedAt))
  if (a.kind !== 'user' || a.isAdmin) return []
  const { data } = await createServerSupabase()!.from('ezine_submissions').select(SUB_COLS)
    .eq('contributor_id', a.userId).order('updated_at', { ascending: false })
  return ((data ?? []) as SubRow[]).map(subFromRow)
}

export type Detail = { submission: EzineSubmission; files: EzineFile[]; notes: EzineNote[]; isOwner: boolean; canReview: boolean }

/** One piece. Contributors see their own with contributor-visible notes; reviewers see any non-draft with all notes (RLS). */
export async function getSubmissionDetail(id: string): Promise<Detail | null> {
  if (!/^[0-9a-z-]{1,64}$/i.test(id)) return null
  const a = await getEzineActor()
  if (a.kind === 'demo') {
    const d = demo()
    const s = d.submissions.find(x => x.id === id)
    if (!s) return null
    return { submission: s, files: d.files.filter(f => f.submissionId === id), notes: d.notes.filter(n => n.submissionId === id), isOwner: s.contributorId === DEMO_USER, canReview: true }
  }
  if (a.kind !== 'user') return null
  const sb = createServerSupabase()!
  const { data } = await sb.from('ezine_submissions').select(SUB_COLS).eq('id', id).maybeSingle()
  if (!data) return null
  const submission = subFromRow(data as SubRow)
  const [{ data: files }, { data: notes }] = await Promise.all([
    sb.from('ezine_submission_files').select(FILE_COLS).eq('submission_id', id).order('uploaded_at'),
    sb.from('ezine_editorial_notes').select(NOTE_COLS).eq('submission_id', id).order('created_at'),
  ])
  return {
    submission, files: ((files ?? []) as SubRow[]).map(fileFromRow), notes: ((notes ?? []) as SubRow[]).map(noteFromRow),
    isOwner: submission.contributorId === a.userId, canReview: a.isEditor,
  }
}

export type SaveInput = {
  id?: unknown; guild?: unknown; issueId?: unknown; type?: unknown; articleType?: unknown; title?: unknown
  authorName?: unknown; penName?: unknown; bodyText?: unknown; pitchSummary?: unknown; targetWordCount?: unknown
  originalityConfirmed?: unknown; submit?: unknown
}
export type Result<T = object> = ({ ok: true } & T) | { ok: false; status: number; message: string }

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\x01-\x08\x0B\x0C\x0E-\x1F]/g, '').trim().slice(0, max) : '')

function validate(input: SaveInput) {
  const title = str(input.title, 200)
  if (!title) return { error: 'Please give your piece a title.' }
  if (!isGuild(input.guild)) return { error: 'Please choose a guild or Special Features.' }
  const type: PieceType = isPieceType(input.type) ? input.type : 'article'
  const articleType = isArticleType(input.articleType) ? input.articleType : null
  const submit = input.submit === true
  const originality = input.originalityConfirmed === true
  if (submit && !originality) return { error: 'Please confirm this piece is your own original work (written in your own words, no AI-written text, sources cited).' }
  const target = input.targetWordCount == null || input.targetWordCount === '' ? null : Number(input.targetWordCount)
  return {
    submit, originality,
    row: {
      title, guild: input.guild, type, article_type: articleType,
      issue_id: typeof input.issueId === 'string' && /^[0-9a-z-]{1,64}$/i.test(input.issueId) ? input.issueId : null,
      author_name: str(input.authorName, 120) || null,
      pen_name: str(input.penName, 120) || null,
      body_text: typeof input.bodyText === 'string' ? input.bodyText.slice(0, 200000) : null,
      pitch_summary: str(input.pitchSummary, 2000) || null,
      target_word_count: target && Number.isFinite(target) && target > 0 ? Math.round(target) : null,
      originality_confirmed: originality,
    },
  }
}

function friendly(msg: string, fallback: string) {
  return /title|original work|no longer|Only editors|many pieces|Sign in|revision right now/.test(msg) ? msg : fallback
}

/** Create or update the contributor's own draft, or submit it (stage draft -> submitted). */
export async function saveMySubmission(input: SaveInput): Promise<Result<{ submission: EzineSubmission; demo: boolean }>> {
  const a = await getEzineActor()
  if (a.kind === 'signed_out') return { ok: false, status: 401, message: 'Please sign in again to submit.' }
  if (!canContribute(a)) return { ok: false, status: 403, message: 'The eZine contributor desk is for community members.' }
  const v = validate(input)
  if ('error' in v) return { ok: false, status: 400, message: v.error! }
  const id = typeof input.id === 'string' && input.id ? input.id : null
  if (id && !/^[0-9a-z-]{1,64}$/i.test(id)) return { ok: false, status: 400, message: 'We couldn’t process that request. Please refresh the page and try again.' }

  if (a.kind === 'demo') {
    const d = demo()
    const now = new Date().toISOString()
    let s = id ? d.submissions.find(x => x.id === id && x.contributorId === DEMO_USER) : undefined
    if (id && !s) return { ok: false, status: 404, message: 'Piece not found.' }
    if (s && !['draft', 'submitted', 'in_review'].includes(s.stage)) return { ok: false, status: 403, message: 'This piece can no longer be edited by its contributor' }
    const r = v.row
    if (!s) {
      s = demoSub({ id: newId('ez'), title: r.title, guild: r.guild, stage: 'draft', submittedAt: null, originalityConfirmed: false, createdAt: now })
      d.submissions.push(s)
    }
    if (input.articleType === undefined) r.article_type = s.articleType
    if (input.issueId === undefined) r.issue_id = s.issueId
    Object.assign(s, {
      title: r.title, guild: r.guild, type: r.type, articleType: r.article_type, issueId: r.issue_id,
      authorName: r.author_name ?? s.authorName ?? 'Demo member', penName: r.pen_name, bodyText: r.body_text, pitchSummary: r.pitch_summary,
      targetWordCount: r.target_word_count, originalityConfirmed: r.originality_confirmed || (s.stage !== 'draft' && s.originalityConfirmed),
      updatedAt: now,
    })
    if (v.submit && s.stage === 'draft') { s.stage = 'submitted'; s.submittedAt = now }
    if (s.stage !== 'draft' && !s.originalityConfirmed) return { ok: false, status: 400, message: 'Please confirm the piece is your own original work' }
    s.wordCount = countWords(s.bodyText)
    s.driveName = driveName(detroitDate(new Date(s.submittedAt ?? now)), s.authorName, s.penName, s.title)
    return { ok: true, submission: s, demo: true }
  }

  const sb = createServerSupabase()!
  if (!id) {
    const { data, error } = await sb.from('ezine_submissions')
      .insert({ ...v.row, contributor_id: (a as { userId: string }).userId, stage: v.submit ? 'submitted' : 'draft' })
      .select(SUB_COLS).single()
    if (error) return { ok: false, status: 400, message: friendly(error.message, 'Sorry, your piece could not be saved. Please try again.') }
    return { ok: true, submission: subFromRow(data as SubRow), demo: false }
  }
  const { data: cur } = await sb.from('ezine_submissions').select('stage, contributor_id').eq('id', id).maybeSingle()
  const c = cur as { stage: EzineStage; contributor_id: string } | null
  if (!c || c.contributor_id !== (a as { userId: string }).userId) return { ok: false, status: 404, message: 'Piece not found.' }
  const patch: Record<string, unknown> = { ...v.row }
  if (input.articleType === undefined) delete patch.article_type
  if (input.issueId === undefined) delete patch.issue_id
  if (!v.row.originality_confirmed && c.stage !== 'draft') delete patch.originality_confirmed
  if (v.submit && c.stage === 'draft') patch.stage = 'submitted'
  const { data, error } = await sb.from('ezine_submissions').update(patch).eq('id', id).select(SUB_COLS).maybeSingle()
  if (error) return { ok: false, status: 400, message: friendly(error.message, 'Sorry, your piece could not be saved. Please try again.') }
  if (!data) return { ok: false, status: 403, message: 'This piece can no longer be edited.' }
  return { ok: true, submission: subFromRow(data as SubRow), demo: false }
}

export async function deleteMyDraft(id: string): Promise<Result> {
  const a = await getEzineActor()
  if (!canContribute(a)) return { ok: false, status: 403, message: 'Not allowed.' }
  if (a.kind === 'demo') {
    const d = demo()
    const i = d.submissions.findIndex(x => x.id === id && x.contributorId === DEMO_USER && x.stage === 'draft')
    if (i < 0) return { ok: false, status: 404, message: 'We couldn’t find that draft. Please go back and try again.' }
    d.submissions.splice(i, 1)
    return { ok: true }
  }
  const { data, error } = await createServerSupabase()!.from('ezine_submissions').delete().eq('id', id).eq('stage', 'draft').select('id')
  if (error || !data?.length) return { ok: false, status: 404, message: 'We couldn’t find that draft. Please go back and try again.' }
  return { ok: true }
}

/** Upload a manuscript / image / attachment for a piece. revision=true bumps the version (submitted / in review). */
export async function uploadSubmissionFile(id: string, file: File, opts: { kind?: unknown; caption?: unknown; credit?: unknown; revision?: boolean; editorSide?: boolean }): Promise<Result<{ file: EzineFile; demo: boolean }>> {
  const a = await getEzineActor()
  if (a.kind === 'signed_out') return { ok: false, status: 401, message: 'Please sign in again.' }
  if (a.kind === 'denied') return { ok: false, status: 403, message: 'Not allowed.' }
  if (!/^[0-9a-z-]{1,64}$/i.test(id)) return { ok: false, status: 400, message: 'We couldn’t process that request. Please refresh the page and try again.' }
  const ext = fileExtension(file.name)
  if (!ALLOWED_EXTENSIONS.includes(ext)) return { ok: false, status: 400, message: 'Please upload a Word, PDF, RTF, text, image or ZIP file.' }
  if (file.size > EZINE_MAX_FILE_BYTES) return { ok: false, status: 400, message: 'Files are limited to 25 MB.' }
  if (file.size === 0) return { ok: false, status: 400, message: 'That file is empty.' }
  const kind: FileKind = opts.kind === 'image' || opts.kind === 'manuscript' || opts.kind === 'other' ? opts.kind
    : opts.kind === 'editor_revision' || opts.kind === 'layout_pdf' ? opts.kind
    : ext.match(/^(png|jpe?g|jfif|heic|heif|webp)$/) ? 'image' : 'manuscript'
  const mime = ALLOWED_MIME.includes(file.type) ? file.type : 'application/octet-stream'
  const detail = await getSubmissionDetail(id)
  if (!detail) return { ok: false, status: 404, message: 'Piece not found.' }
  const s = detail.submission
  const editorUpload = !!opts.editorSide && detail.canReview && a.kind !== 'demo' ? true : !!opts.editorSide && a.kind === 'demo'
  if (!editorUpload) {
    if (!detail.isOwner && a.kind !== 'demo') return { ok: false, status: 403, message: 'Not your submission.' }
    if (a.kind === 'demo' && s.contributorId !== DEMO_USER && !opts.editorSide) return { ok: false, status: 403, message: 'Not your submission.' }
    if (!['draft', 'submitted', 'in_review'].includes(s.stage)) return { ok: false, status: 403, message: 'This piece can no longer take new files' }
  }

  let version = s.currentVersion
  if (opts.revision && !editorUpload && s.stage !== 'draft') {
    if (a.kind === 'demo') { s.currentVersion += 1; s.revisionRequested = false; version = s.currentVersion }
    else {
      const { data, error } = await createServerSupabase()!.rpc('ezine_mark_revision', { p_submission: id })
      if (error) return { ok: false, status: 400, message: friendly(error.message, 'We couldn’t record the revision. Please try again.') }
      version = Number(data)
    }
  }

  const path = s.contributorId + '/' + s.id + '/' + crypto.randomUUID() + '-' + safeSegment(file.name)
  if (a.kind === 'demo') {
    const d = demo()
    const n = d.files.filter(f => f.submissionId === id && f.kind === kind).length
    const f: EzineFile = {
      id: newId('ezf'), submissionId: id, version, kind, storagePath: path, originalFilename: file.name,
      storedFilename: (s.driveName ?? 'piece') + (kind === 'manuscript' ? '' : '_' + kind) + (n ? '_' + (n + 1) : '') + '.' + ext,
      mimeType: mime, sizeBytes: file.size, caption: str(opts.caption, 300) || null, credit: str(opts.credit, 200) || null, uploadedAt: new Date().toISOString(),
    }
    d.files.push(f)
    d.blobs[path] = { bytes: new Uint8Array(await file.arrayBuffer()), mime }
    return { ok: true, file: f, demo: true }
  }
  const sb = createServerSupabase()!
  const { error: upErr } = await sb.storage.from(EZINE_BUCKET).upload(path, file, { contentType: mime === 'application/octet-stream' ? undefined : mime, upsert: false })
  if (upErr) return { ok: false, status: 400, message: 'The file could not be uploaded. ' + (upErr.message || '') }
  const { data, error } = await sb.from('ezine_submission_files')
    .insert({ submission_id: id, version, kind, storage_path: path, original_filename: file.name.slice(0, 200), stored_filename: 'pending', mime_type: mime, size_bytes: file.size, caption: str(opts.caption, 300) || null, credit: str(opts.credit, 200) || null })
    .select(FILE_COLS).single()
  if (error) {
    await sb.storage.from(EZINE_BUCKET).remove([path])
    return { ok: false, status: 400, message: friendly(error.message, 'The file could not be attached to your piece.') }
  }
  return { ok: true, file: fileFromRow(data as SubRow), demo: false }
}

/** Short-lived signed URL for a file (or demo bytes). RLS on storage decides access. */
export async function getFileForDownload(fileId: string): Promise<Result<{ url?: string; bytes?: Uint8Array; mime: string; filename: string }>> {
  if (!/^[0-9a-z-]{1,64}$/i.test(fileId)) return { ok: false, status: 400, message: 'We couldn’t process that request. Please refresh the page and try again.' }
  const a = await getEzineActor()
  if (a.kind === 'signed_out') return { ok: false, status: 401, message: 'Please sign in.' }
  if (a.kind === 'denied') return { ok: false, status: 403, message: 'Not allowed.' }
  if (a.kind === 'demo') {
    const d = demo()
    const f = d.files.find(x => x.id === fileId)
    if (!f) return { ok: false, status: 404, message: 'We couldn’t find that file. Please go back and try again.' }
    const b = d.blobs[f.storagePath]
    return { ok: true, bytes: b?.bytes ?? new TextEncoder().encode('Demo file.\n'), mime: b?.mime ?? 'text/plain', filename: f.storedFilename }
  }
  const sb = createServerSupabase()!
  const { data } = await sb.from('ezine_submission_files').select(FILE_COLS).eq('id', fileId).maybeSingle()
  if (!data) return { ok: false, status: 404, message: 'We couldn’t find that file. Please go back and try again.' }
  const f = fileFromRow(data as SubRow)
  const { data: signed, error } = await sb.storage.from(EZINE_BUCKET).createSignedUrl(f.storagePath, 60 * 5, { download: f.storedFilename })
  if (error || !signed) return { ok: false, status: 403, message: 'You do not have access to this file.' }
  return { ok: true, url: signed.signedUrl, mime: f.mimeType ?? 'application/octet-stream', filename: f.storedFilename }
}

// ---------------------------------------------------------------- editor / owner
export async function listForReview(): Promise<{ submissions: EzineSubmission[]; issues: EzineIssue[]; files: EzineFile[]; notes: EzineNote[]; demo: boolean } | null> {
  const a = await getEzineActor()
  if (!canReview(a)) return null
  const issues = await listIssues()
  if (a.kind === 'demo') {
    const d = demo()
    return { submissions: d.submissions.filter(s => s.stage !== 'draft'), issues, files: d.files, notes: d.notes, demo: true }
  }
  const sb = createServerSupabase()!
  const { data } = await sb.from('ezine_submissions').select(SUB_COLS).neq('stage', 'draft').order('updated_at', { ascending: false }).limit(1000)
  const subs = ((data ?? []) as SubRow[]).map(subFromRow)
  const ids = subs.map(s => s.id)
  let files: EzineFile[] = []
  let notes: EzineNote[] = []
  if (ids.length) {
    const [{ data: f }, { data: n }] = await Promise.all([
      sb.from('ezine_submission_files').select(FILE_COLS).in('submission_id', ids).order('uploaded_at'),
      sb.from('ezine_editorial_notes').select(NOTE_COLS).in('submission_id', ids).order('created_at'),
    ])
    files = ((f ?? []) as SubRow[]).map(fileFromRow)
    notes = ((n ?? []) as SubRow[]).map(noteFromRow)
  }
  return { submissions: subs, issues, files, notes, demo: false }
}

export type ReviewPatch = {
  stage?: unknown; claim?: unknown; assignEditorName?: unknown; issueId?: unknown; note?: unknown; noteVisibility?: unknown
  revisionRequest?: unknown; signoff?: unknown; readyForPublish?: unknown; reason?: unknown
}

export async function reviewSubmission(id: string, p: ReviewPatch): Promise<Result<{ submission: EzineSubmission; notes: EzineNote[] }>> {
  const a = await getEzineActor()
  if (!canReview(a)) return { ok: false, status: a.kind === 'signed_out' ? 401 : 403, message: 'Editor access required.' }
  if (!/^[0-9a-z-]{1,64}$/i.test(id)) return { ok: false, status: 400, message: 'We couldn’t process that request. Please refresh the page and try again.' }
  if (p.stage !== undefined && (!isStage(p.stage) || p.stage === 'draft')) return { ok: false, status: 400, message: 'Unknown stage.' }
  const myName = a.kind === 'demo' ? 'Demo editor' : ((a as { name: string | null }).name || (a as { email: string | null }).email?.split('@')[0] || 'Editor')
  const myId = a.kind === 'demo' ? 'mock-editor' : (a as { userId: string }).userId
  const now = new Date().toISOString()

  const update: Record<string, unknown> = {}
  if (p.stage !== undefined) update.stage = p.stage
  if (p.claim === true) { update.assigned_editor_id = a.kind === 'demo' ? null : myId; update.assigned_editor_name = myName }
  if (p.claim === false) { update.assigned_editor_id = null; update.assigned_editor_name = null }
  if (typeof p.assignEditorName === 'string') update.assigned_editor_name = str(p.assignEditorName, 80) || null
  if (p.issueId !== undefined) update.issue_id = typeof p.issueId === 'string' && /^[0-9a-z-]{1,64}$/i.test(p.issueId) ? p.issueId : null
  if (typeof p.readyForPublish === 'boolean') update.ready_for_publish = p.readyForPublish
  if (p.stage === 'held_future' && typeof p.reason === 'string') update.held_reason = str(p.reason, 500) || null
  if (p.stage === 'archived' && typeof p.reason === 'string') update.archive_reason = str(p.reason, 500) || null
  if (p.signoff === 'edit1' || p.signoff === 'edit2' || p.signoff === 'final_edit') {
    update[p.signoff + '_by'] = myName
    update[p.signoff + '_at'] = now
  }
  const noteBody = str(p.note, 8000)
  const revision = p.revisionRequest === true
  if (revision && !noteBody) return { ok: false, status: 400, message: 'Please write what changes you are asking for.' }
  if (revision) update.revision_requested = true

  if (a.kind === 'demo') {
    const d = demo()
    const s = d.submissions.find(x => x.id === id && x.stage !== 'draft')
    if (!s) return { ok: false, status: 404, message: 'Piece not found.' }
    const from = s.stage
    if (update.stage !== undefined) s.stage = update.stage as EzineStage
    if ('assigned_editor_name' in update) { s.assignedEditorName = update.assigned_editor_name as string | null; s.assignedEditorId = update.assigned_editor_id as string | null }
    if ('issue_id' in update) s.issueId = update.issue_id as string | null
    if ('ready_for_publish' in update) s.readyForPublish = update.ready_for_publish as boolean
    if ('held_reason' in update) s.heldReason = update.held_reason as string | null
    if ('archive_reason' in update) s.archiveReason = update.archive_reason as string | null
    if (p.signoff === 'edit1') s.edit1At = now
    if (p.signoff === 'edit2') s.edit2At = now
    if (p.signoff === 'final_edit') s.finalEditAt = now
    if (revision) s.revisionRequested = true
    s.updatedAt = now
    if (from !== s.stage) d.notes.push({ id: newId('ezn'), submissionId: id, authorName: myName, body: 'Stage: ' + from + ' -> ' + s.stage, visibility: 'internal', kind: 'stage_change', fromStage: from, toStage: s.stage, createdAt: now })
    if (noteBody) d.notes.push({ id: newId('ezn'), submissionId: id, authorName: myName, body: noteBody, visibility: revision || p.noteVisibility === 'contributor' ? 'contributor' : 'internal', kind: revision ? 'revision_request' : 'note', fromStage: null, toStage: null, createdAt: now })
    if (p.signoff) d.notes.push({ id: newId('ezn'), submissionId: id, authorName: myName, body: 'Signed off: ' + String(p.signoff).replace('_', ' '), visibility: 'internal', kind: 'signoff', fromStage: null, toStage: null, createdAt: now })
    return { ok: true, submission: s, notes: d.notes.filter(n => n.submissionId === id) }
  }

  const sb = createServerSupabase()!
  if (Object.keys(update).length) {
    const { data, error } = await sb.from('ezine_submissions').update(update).eq('id', id).select('id').maybeSingle()
    if (error) return { ok: false, status: 400, message: friendly(error.message, 'We couldn’t save the change. Please try again.') }
    if (!data) return { ok: false, status: 404, message: 'Piece not found.' }
  }
  if (noteBody) {
    const { error } = await sb.from('ezine_editorial_notes').insert({
      submission_id: id, body: noteBody, visibility: revision || p.noteVisibility === 'contributor' ? 'contributor' : 'internal',
      kind: revision ? 'revision_request' : 'note',
    })
    if (error) return { ok: false, status: 400, message: 'We couldn’t save the note. Please try again.' }
  }
  if (p.signoff) {
    await sb.from('ezine_editorial_notes').insert({ submission_id: id, body: 'Signed off: ' + String(p.signoff).replace('_', ' '), visibility: 'internal', kind: 'signoff' })
  }
  const { data } = await sb.from('ezine_submissions').select(SUB_COLS).eq('id', id).maybeSingle()
  if (!data) return { ok: false, status: 404, message: 'Piece not found.' }
  const { data: notes } = await sb.from('ezine_editorial_notes').select(NOTE_COLS).eq('submission_id', id).order('created_at')
  return { ok: true, submission: subFromRow(data as SubRow), notes: ((notes ?? []) as SubRow[]).map(noteFromRow) }
}

/**
 * .zip of an issue's pieces for Canva / layout import.
 * Layout: <Issue>/<Guild>/<Stage>/<DriveName>/  with the pasted text as <DriveName>.txt plus every attachment
 * under its standardized stored name, and a manifest.csv listing everything.
 */
export async function exportIssueZip(opts: { issueId: string | null; stages: EzineStage[]; ids?: string[] }): Promise<Result<{ bytes: Uint8Array; filename: string }>> {
  const a = await getEzineActor()
  if (!canReview(a)) return { ok: false, status: a.kind === 'signed_out' ? 401 : 403, message: 'Editor access required.' }
  const all = await listForReview()
  if (!all) return { ok: false, status: 403, message: 'Editor access required.' }
  const stages = opts.stages.length ? opts.stages : (['final_approved'] as EzineStage[])
  let subs = all.submissions.filter(s => stages.includes(s.stage))
  if (opts.issueId) subs = subs.filter(s => s.issueId === opts.issueId)
  if (opts.ids?.length) subs = subs.filter(s => opts.ids!.includes(s.id))
  const issue = all.issues.find(i => i.id === opts.issueId)
  const root = safeSegment((issue ? (issue.monthsLabel ? issue.monthsLabel + ' ' : '') + issue.title : 'All issues').replace(/\s+/g, '_'))
  const entries: ZipEntry[] = []
  const manifest = ['drive_name,title,author,pen_name,guild,stage,type,word_count,files']
  const csv = (v: unknown) => '"' + String(v ?? '').replace(/"/g, '""') + '"'
  const enc = new TextEncoder()

  const bytesFor = async (f: EzineFile): Promise<Uint8Array | null> => {
    if (a.kind === 'demo') return demo().blobs[f.storagePath]?.bytes ?? enc.encode('Demo file.\n')
    const { data, error } = await createServerSupabase()!.storage.from(EZINE_BUCKET).download(f.storagePath)
    if (error || !data) return null
    return new Uint8Array(await data.arrayBuffer())
  }

  for (const s of subs) {
    const name = s.driveName ?? driveName(detroitDate(new Date(s.submittedAt ?? s.createdAt)), s.authorName, s.penName, s.title)
    const dir = root + '/' + safeSegment(s.guild) + '/' + safeSegment(STAGE_LABEL_DIR[s.stage]) + '/' + safeSegment(name) + '/'
    const header = [s.title, 'Date: ' + detroitDate(new Date(s.submittedAt ?? s.createdAt)), 'Writer: ' + (s.authorName ?? '') + (s.penName ? ' (' + s.penName + ')' : ''), 'Guild: ' + s.guild, '']
    if (s.pitchSummary) header.push('Pitch: ' + s.pitchSummary, '')
    if (s.bodyText) entries.push({ name: dir + safeSegment(name) + '.txt', data: enc.encode(header.join('\n') + '\n' + s.bodyText + '\n') })
    const files = all.files.filter(f => f.submissionId === s.id)
    const names: string[] = []
    for (const f of files) {
      const b = await bytesFor(f)
      if (!b) continue
      entries.push({ name: dir + safeSegment(f.storedFilename), data: b })
      names.push(f.storedFilename)
    }
    if (!s.bodyText && !files.length) entries.push({ name: dir + safeSegment(name) + '.txt', data: enc.encode(header.join('\n') + '\n(No text or files attached.)\n') })
    manifest.push([name, s.title, s.authorName, s.penName, s.guild, s.stage, s.type, s.wordCount, names.join('; ')].map(csv).join(','))
  }
  entries.push({ name: root + '/manifest.csv', data: enc.encode(manifest.join('\n') + '\n') })
  return { ok: true, bytes: buildZip(entries), filename: 'PurpleDoor_eZine_' + root + '.zip' }
}

const STAGE_LABEL_DIR: Record<EzineStage, string> = {
  draft: 'Draft', submitted: '01_Submissions_and_Pitches', in_review: '02_In_Review_and_Editing', final_approved: '03_Final_Approved_Content',
  published: 'Published', held_future: 'Held_for_Future_Issue', archived: '04_Archive',
}

/** Owner-only check helper for /admin pages (demo mode allowed). */
export async function ownerCanOpenEzineAdmin(): Promise<boolean> {
  const admin = await checkAdmin()
  return admin.ok
}
