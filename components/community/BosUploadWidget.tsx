'use client'
import BosIcon from '@/components/community/BosIcon'
import { useState } from 'react'

export interface UploadedWorkPreview {
  id: string
  kind: string
  title: string | null
  originalName: string | null
  mimeType: string | null
  byteSize: number
  exifStripped?: boolean
}

function formatBytes(n: number): string {
  if (n < 1024) return n + ' B'
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB'
  return (n / (1024 * 1024)).toFixed(1) + ' MB'
}

export default function BosUploadWidget({
  initialUsedBytes,
  quotaBytes,
  hiddenInputName = 'uploadIds',
}: {
  initialUsedBytes: number
  quotaBytes: number
  hiddenInputName?: string
}) {
  const [attached, setAttached] = useState<UploadedWorkPreview[]>([])
  const [usedBytes, setUsedBytes] = useState(initialUsedBytes)
  const [uploading, setUploading] = useState(false)
  const [err, setErr] = useState('')
  const [note, setNote] = useState('')

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setErr('')
    setNote('')
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('title', file.name)
      const res = await fetch('/api/community/bos/uploads', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setErr(data.message || 'Upload failed.')
        return
      }
      const up: UploadedWorkPreview = { ...data.upload, exifStripped: !!data.exifStripped }
      setAttached(prev => [...prev, up])
      setUsedBytes(prev => prev + (up.byteSize || 0))
      setNote(
        up.exifStripped
          ? 'We’ve saved your file privately and removed any location details from your photos.'
          : up.kind === 'audio'
            ? 'Audio uploaded privately to your Book of Shadows.'
            : 'Uploaded privately to your Book of Shadows.'
      )
      e.target.value = ''
    } catch {
      setErr('Network error while uploading. Try again when online.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div style={{ padding: 12, borderRadius: 8, border: '1px dashed var(--line)', background: 'var(--raised)' }}>
      <input type="hidden" name={hiddenInputName} value={attached.map(a => a.id).join(',')} />
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <label style={{ fontSize: 14, fontWeight: 500 }}>
          Attach a picture, PDF, or audio recording. It will stay private, and we’ll remove any location details from your photos.{' '}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/webm,audio/ogg"
            onChange={handleFileChange}
            disabled={uploading}
            style={{ fontSize: 13 }}
          />
        </label>
        <span style={{ fontSize: 12, color: 'var(--muted)' }}>
          Storage used: {formatBytes(usedBytes)} / {formatBytes(quotaBytes)}
        </span>
      </div>
      {uploading && <p style={{ fontSize: 13, color: 'var(--muted)', margin: '6px 0 0' }}>Uploading &amp; verifying file…</p>}
      {err && <p style={{ fontSize: 13, color: 'var(--danger)', margin: '6px 0 0' }}>{err}</p>}
      {note && <p style={{ fontSize: 13, color: 'var(--accent)', margin: '6px 0 0' }}>{note}</p>}
      {attached.length > 0 && (
        <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 13 }}>
          {attached.map(a => (
            <li key={a.id}>
              <BosIcon name={a.kind === 'audio' ? 'audio' : a.kind === 'pdf' ? 'document' : 'image'} />
              {a.title || a.originalName} ({formatBytes(a.byteSize)})
              {a.exifStripped ? ' · Location details removed' : ''}{' '}
              <button
                type="button"
                onClick={() => setAttached(prev => prev.filter(x => x.id !== a.id))}
                style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontSize: 12 }}
              >
                remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
