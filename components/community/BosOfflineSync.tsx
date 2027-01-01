'use client'
import { useEffect, useState, useCallback } from 'react'

export interface QueuedBosDraft {
  clientId: string
  userId: string
  entryId: string
  op: 'create' | 'update' | 'delete'
  payload: {
    title: string
    body: string
    entryType: string
    sectionId: string | null
    wheelDay: string
    bodyFormat: 'plain' | 'markdown'
    pinned: boolean
    moonPhase: string
    entryDate: string
    tagsRaw: string
    linkedEntryIds: string[]
    uploadIds: string[]
  }
  baseUpdatedAt: string | null
  queuedAt: string
  attempts: number
  lastError?: string
}

const DB_NAME = 'pd-offline'
const DB_VERSION = 1
const DRAFT_STORE = 'draft_queue'
const CACHE_STORE = 'bos_cache'
const FALLBACK_KEY = 'pd_bos_draft_queue_v1'

function openOfflineDb(): Promise<IDBDatabase | null> {
  return new Promise(resolve => {
    if (typeof indexedDB === 'undefined') return resolve(null)
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(DRAFT_STORE)) {
          db.createObjectStore(DRAFT_STORE, { keyPath: 'clientId' })
        }
        if (!db.objectStoreNames.contains(CACHE_STORE)) {
          db.createObjectStore(CACHE_STORE, { keyPath: 'id' })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

async function readAllDrafts(userId: string): Promise<QueuedBosDraft[]> {
  const db = await openOfflineDb()
  if (!db) {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY)
      const list = raw ? (JSON.parse(raw) as QueuedBosDraft[]) : []
      return list.filter(d => d.userId === userId).sort((a, b) => a.queuedAt.localeCompare(b.queuedAt))
    } catch {
      return []
    }
  }
  return new Promise(resolve => {
    const tx = db.transaction(DRAFT_STORE, 'readonly')
    const req = tx.objectStore(DRAFT_STORE).getAll()
    req.onsuccess = () => {
      const list = (req.result as QueuedBosDraft[]).filter(d => d.userId === userId)
      list.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt))
      resolve(list)
    }
    req.onerror = () => resolve([])
  })
}

export async function enqueueBosDraft(draft: QueuedBosDraft): Promise<void> {
  const db = await openOfflineDb()
  if (!db) {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY)
      const list = raw ? (JSON.parse(raw) as QueuedBosDraft[]) : []
      const next = [...list.filter(d => d.clientId !== draft.clientId), draft]
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(next))
    } catch {}
    return
  }
  await new Promise<void>(resolve => {
    const tx = db.transaction(DRAFT_STORE, 'readwrite')
    tx.objectStore(DRAFT_STORE).put(draft)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}

async function removeDraft(clientId: string): Promise<void> {
  const db = await openOfflineDb()
  if (!db) {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY)
      const list = raw ? (JSON.parse(raw) as QueuedBosDraft[]) : []
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(list.filter(d => d.clientId !== clientId)))
    } catch {}
    return
  }
  await new Promise<void>(resolve => {
    const tx = db.transaction(DRAFT_STORE, 'readwrite')
    tx.objectStore(DRAFT_STORE).delete(clientId)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}

export default function BosOfflineSync({
  userId,
  formId = 'bos-composer-form',
}: {
  userId: string
  formId?: string
}) {
  const [online, setOnline] = useState(true)
  const [pending, setPending] = useState<QueuedBosDraft[]>([])
  const [syncing, setSyncing] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')

  const refreshQueue = useCallback(async () => {
    const list = await readAllDrafts(userId)
    setPending(list)
    return list
  }, [userId])

  const syncQueue = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return
    const list = await readAllDrafts(userId)
    if (list.length === 0) return
    setSyncing(true)
    let syncedCount = 0
    let conflictCount = 0
    let authError = false

    for (const item of list) {
      try {
        const res = await fetch('/api/community/bos/entries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            op: item.op,
            id: item.entryId,
            baseUpdatedAt: item.baseUpdatedAt,
            ...item.payload,
          }),
        })
        if (res.status === 401) {
          authError = true
          break
        }
        if (res.status === 409) {
          // Clean conflict rule: keep server version and save offline version as a separate copy
          const dateLabel = item.queuedAt.slice(0, 10)
          const copyRes = await fetch('/api/community/bos/entries', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              op: 'create',
              id: crypto.randomUUID(),
              ...item.payload,
              title: (item.payload.title || 'Untitled') + ' (offline copy, ' + dateLabel + ')',
            }),
          })
          if (copyRes.ok) {
            await removeDraft(item.clientId)
            conflictCount++
          }
          continue
        }
        if (res.ok) {
          await removeDraft(item.clientId)
          syncedCount++
        }
      } catch {
        // Network dropped mid-sync; keep remaining in queue
        break
      }
    }

    const remaining = await refreshQueue()
    setSyncing(false)

    if (authError) {
      setStatusMsg('Sign in to sync your saved offline drafts.')
    } else if (conflictCount > 0) {
      setStatusMsg('We kept both versions for ' + conflictCount + ' entry(s) edited elsewhere. Reload to view.')
    } else if (syncedCount > 0 && remaining.length === 0) {
      setStatusMsg('Synced ' + syncedCount + ' offline entry(s). Reloading…')
      window.location.reload()
    }
  }, [userId, refreshQueue])

  useEffect(() => {
    setOnline(typeof navigator === 'undefined' ? true : navigator.onLine)
    refreshQueue().then(list => {
      if (list.length > 0 && navigator.onLine) syncQueue()
    })

    const onOnline = () => {
      setOnline(true)
      syncQueue()
    }
    const onOffline = () => setOnline(false)

    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    // Intercept form submit when offline so member never loses work
    const form = document.getElementById(formId) as HTMLFormElement | null
    const onSubmit = async (e: SubmitEvent) => {
      if (navigator.onLine) return
      e.preventDefault()
      if (!form) return
      const fd = new FormData(form)
      const body = String(fd.get('body') ?? '').trim()
      if (!body) return
      const clientId = crypto.randomUUID()
      const entryId = crypto.randomUUID()
      const draft: QueuedBosDraft = {
        clientId,
        userId,
        entryId,
        op: 'create',
        payload: {
          title: String(fd.get('title') ?? ''),
          body,
          entryType: String(fd.get('entryType') ?? 'note'),
          sectionId: String(fd.get('sectionId') ?? '') || null,
          wheelDay: String(fd.get('wheelDay') ?? ''),
          bodyFormat: fd.get('bodyFormat') === 'plain' ? 'plain' : 'markdown',
          pinned: fd.get('pinned') === 'on',
          moonPhase: String(fd.get('moonPhase') ?? ''),
          entryDate: String(fd.get('entryDate') ?? ''),
          tagsRaw: String(fd.get('tags') ?? ''),
          linkedEntryIds: String(fd.get('linkedEntryIds') ?? '').split(',').map(s => s.trim()).filter(Boolean),
          uploadIds: String(fd.get('uploadIds') ?? '').split(',').map(s => s.trim()).filter(Boolean),
        },
        baseUpdatedAt: null,
        queuedAt: new Date().toISOString(),
        attempts: 0,
      }
      await enqueueBosDraft(draft)
      await refreshQueue()
      form.reset()
      setStatusMsg('We’ve saved this on your device and will copy it to your account automatically when you’re back online.')
    }

    form?.addEventListener('submit', onSubmit)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      form?.removeEventListener('submit', onSubmit)
    }
  }, [userId, formId, refreshQueue, syncQueue])

  if (online && pending.length === 0 && !statusMsg) return null

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        padding: '10px 14px',
        borderRadius: 8,
        border: '1px solid var(--line)',
        background: 'var(--raised)',
        marginBottom: 14,
        fontSize: 14,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
      }}
    >
      <div>
        {!online && <strong>Offline mode:</strong>}{' '}
        {statusMsg ||
          (pending.length > 0
            ? pending.length + ' Book of Shadows draft(s) saved on this device, waiting to sync.'
            : 'Anything you write while offline will stay on this device until you reconnect. We’ll then save it to your account.')}
      </div>
      {online && pending.length > 0 && (
        <button
          type="button"
          onClick={syncQueue}
          disabled={syncing}
          style={{
            padding: '5px 12px',
            borderRadius: 6,
            border: '1px solid var(--line)',
            background: 'var(--btn-bg)',
            color: 'var(--btn-fg)',
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          {syncing ? 'Syncing…' : 'Sync now (' + pending.length + ')'}
        </button>
      )}
    </div>
  )
}
