'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  FORAGING_PHOTO_ACCEPT,
  FORAGING_PHOTO_PRIVACY_NOTE,
  MAX_FORAGING_PHOTOS,
  MAX_FORAGING_PHOTO_BYTES,
  type ForagingPhoto,
} from '@/lib/community/foraging'

const ROSE = '#d4a496'
const CLAY = '#8f5b52'

const privacyPill: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  fontSize: 12,
  padding: '2px 10px',
  borderRadius: 999,
  border: '1px solid ' + ROSE,
  color: ROSE,
  background: 'rgba(139, 91, 82, 0.18)',
}

const thumbBtn: CSSProperties = {
  padding: 0,
  border: '1px solid ' + ROSE,
  borderRadius: 8,
  overflow: 'hidden',
  background: 'var(--bg)',
  cursor: 'zoom-in',
  width: 104,
  height: 104,
  display: 'block',
}

const removeBtn: CSSProperties = {
  position: 'absolute',
  top: 4,
  right: 4,
  width: 24,
  height: 24,
  borderRadius: 999,
  border: '1px solid ' + ROSE,
  background: CLAY,
  color: '#fcf4f3',
  fontSize: 14,
  lineHeight: '20px',
  cursor: 'pointer',
  padding: 0,
}

const addLabel: CSSProperties = {
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  cursor: 'pointer',
  border: '1px dashed ' + ROSE,
  color: ROSE,
  borderRadius: 8,
  padding: '8px 14px',
  fontSize: 14,
  background: 'rgba(139, 91, 82, 0.12)',
}

export function PrivacyNote() {
  return (
    <span style={privacyPill}>
      <span aria-hidden="true">🔒</span> {FORAGING_PHOTO_PRIVACY_NOTE}
    </span>
  )
}

/** Gently downscale large phone photos in the browser (also drops EXIF/GPS). Falls back to the original. */
export async function optimizeForagingPhoto(file: File): Promise<Blob> {
  const type = (file.type || '').toLowerCase()
  const isHeic = type.includes('heic') || type.includes('heif') || /\.hei[cf]$/i.test(file.name)
  if (isHeic || typeof createImageBitmap !== 'function') return file
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions)
    const maxSide = 2048
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && file.size <= 1.5 * 1024 * 1024) {
      bitmap.close?.()
      return file
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close?.()
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.86))
    if (blob && blob.size < file.size) return blob
    return file
  } catch {
    return file
  }
}

export function photoFileProblem(file: File): string | null {
  const type = (file.type || '').toLowerCase()
  const okType = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'].includes(type)
    || (!type && /\.(jpe?g|png|webp|hei[cf])$/i.test(file.name))
  if (!okType) return file.name + ': please choose a JPG, PNG, WebP, or HEIC photo.'
  if (file.size > MAX_FORAGING_PHOTO_BYTES * 2.5) return file.name + ': this photo is too large (10 MB max after resizing).'
  return null
}

function Lightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Private foraging photo preview"
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(12, 8, 10, 0.88)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
      }}
    >
      <div onClick={e => e.stopPropagation()} style={{ maxWidth: 'min(960px, 100%)', textAlign: 'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: 10, border: '2px solid ' + ROSE, boxShadow: '0 10px 40px rgba(0,0,0,.5)' }}
        />
        <div style={{ marginTop: 12, display: 'flex', gap: 12, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
          <PrivacyNote />
          <button
            type="button"
            onClick={onClose}
            style={{ background: CLAY, color: '#fcf4f3', border: '1px solid ' + ROSE, borderRadius: 999, padding: '6px 16px', cursor: 'pointer', fontFamily: 'inherit' }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

/** Local previews for photos chosen on the "New Sighting" form (uploaded after the entry is saved). */
export function PendingPhotoPicker({
  files,
  onChange,
  disabled,
}: {
  files: File[]
  onChange: (files: File[]) => void
  disabled?: boolean
}) {
  const [previews, setPreviews] = useState<string[]>([])
  const [problem, setProblem] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const urls = files.map(f => URL.createObjectURL(f))
    setPreviews(urls)
    return () => { urls.forEach(u => URL.revokeObjectURL(u)) }
  }, [files])

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!chosen.length) return
    const problems: string[] = []
    const next = [...files]
    for (const f of chosen) {
      const p = photoFileProblem(f)
      if (p) { problems.push(p); continue }
      if (next.length >= MAX_FORAGING_PHOTOS) { problems.push('Up to ' + MAX_FORAGING_PHOTOS + ' private photos per sighting.'); break }
      next.push(f)
    }
    setProblem(problems[0] ?? null)
    onChange(next)
  }

  return (
    <div data-testid="foraging-photo-picker">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>
          Private photos (up to {MAX_FORAGING_PHOTOS}). We automatically remove location details from your photos and never send them to a plant identification service.
        </span>
        <PrivacyNote />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        {files.map((f, i) => (
          <div key={f.name + i} style={{ position: 'relative' }}>
            {previews[i] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previews[i]}
                alt={'Selected private photo ' + (i + 1)}
                style={{ width: 104, height: 104, objectFit: 'cover', borderRadius: 8, border: '1px solid ' + ROSE, display: 'block' }}
              />
            )}
            <button
              type="button"
              aria-label={'Remove selected photo ' + (i + 1)}
              onClick={() => onChange(files.filter((_, j) => j !== i))}
              style={removeBtn}
            >
              ×
            </button>
          </div>
        ))}
        {files.length < MAX_FORAGING_PHOTOS && (
          <label style={{ ...addLabel, opacity: disabled ? 0.6 : 1 }}>
            <span aria-hidden="true">📷</span> {files.length ? 'Add more photos' : 'Add private photos'}
            <input
              ref={inputRef}
              id="fg-photos"
              type="file"
              multiple
              accept={FORAGING_PHOTO_ACCEPT}
              disabled={disabled}
              onChange={pick}
              style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}
            />
          </label>
        )}
        <span style={{ fontSize: 12, color: 'var(--muted)' }}>{files.length}/{MAX_FORAGING_PHOTOS}</span>
      </div>
      {problem && <div style={{ fontSize: 13, color: '#f3a6a6', marginTop: 6 }}>{problem}</div>}
    </div>
  )
}

/** Saved private photos on an existing entry card: thumbnails, lightbox, add, remove. */
export function EntryPhotos({
  entryId,
  title,
  photos,
  onPhotosChange,
}: {
  entryId: string
  title: string
  photos: ForagingPhoto[]
  onPhotosChange: (photos: ForagingPhoto[]) => void
}) {
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [lightbox, setLightbox] = useState<ForagingPhoto | null>(null)

  async function uploadOne(blob: Blob, name: string): Promise<{ ok: boolean; photos?: ForagingPhoto[]; message?: string }> {
    const fd = new FormData()
    fd.append('entryId', entryId)
    fd.append('file', blob, name)
    const res = await fetch('/api/community/foraging/photos', { method: 'POST', body: fd })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.ok) return { ok: false, message: data.message ?? 'Photo upload failed.' }
    return { ok: true, photos: data.photos }
  }

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!chosen.length) return
    setBusy(true)
    setStatus(null)
    let current = photos
    try {
      for (const f of chosen) {
        if (current.length >= MAX_FORAGING_PHOTOS) { setStatus('Up to ' + MAX_FORAGING_PHOTOS + ' private photos per sighting.'); break }
        const p = photoFileProblem(f)
        if (p) { setStatus(p); continue }
        const blob = await optimizeForagingPhoto(f)
        if (blob.size > MAX_FORAGING_PHOTO_BYTES) { setStatus(f.name + ': photo exceeds the 10 MB limit.'); continue }
        const r = await uploadOne(blob, blob.type === 'image/jpeg' ? 'photo.jpg' : f.name)
        if (!r.ok) { setStatus(r.message ?? 'Photo upload failed.'); break }
        current = r.photos ?? current
        onPhotosChange(current)
      }
    } finally {
      setBusy(false)
    }
  }

  async function remove(photo: ForagingPhoto) {
    setBusy(true)
    setStatus(null)
    try {
      const res = await fetch('/api/community/foraging/photos', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entryId, path: photo.path }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) { setStatus(data.message ?? 'Could not remove photo.'); return }
      onPhotosChange(data.photos ?? photos.filter(p => p.path !== photo.path))
      if (lightbox?.path === photo.path) setLightbox(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div data-testid="foraging-entry-photos" style={{ marginTop: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        {photos.map((p, i) => (
          <div key={p.path} style={{ position: 'relative' }}>
            <button type="button" onClick={() => setLightbox(p)} style={thumbBtn} aria-label={'Open private photo ' + (i + 1) + ' for ' + title}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.url}
                alt={title + ' private field photo ' + (i + 1)}
                loading="lazy"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            </button>
            <button
              type="button"
              disabled={busy}
              aria-label={'Remove private photo ' + (i + 1)}
              title="Remove photo"
              onClick={() => remove(p)}
              style={removeBtn}
            >
              ×
            </button>
          </div>
        ))}
        {photos.length < MAX_FORAGING_PHOTOS && (
          <label style={{ ...addLabel, opacity: busy ? 0.6 : 1 }}>
            <span aria-hidden="true">📷</span> {busy ? 'Working…' : photos.length ? 'Add photo' : 'Add private photos'}
            <input
              type="file"
              multiple
              accept={FORAGING_PHOTO_ACCEPT}
              disabled={busy}
              onChange={pick}
              aria-label={'Add private photos to ' + title}
              style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}
            />
          </label>
        )}
        <PrivacyNote />
        {photos.length > 0 && <span style={{ fontSize: 12, color: 'var(--muted)' }}>{photos.length}/{MAX_FORAGING_PHOTOS}</span>}
      </div>
      {status && <div style={{ fontSize: 13, color: '#f3a6a6', marginTop: 6 }}>{status}</div>}
      {lightbox && <Lightbox src={lightbox.url} alt={title + ' private field photo'} onClose={() => setLightbox(null)} />}
    </div>
  )
}
