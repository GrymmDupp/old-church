'use client'
import { useState } from 'react'
import {
  AUDIO_KIND_LABELS,
  SABBAT_LABELS,
  formatDuration,
  type AudioPracticeItem,
  type AudioPracticeKind,
  type SabbatKey,
} from '@/lib/community/audio-practices'

export default function AudioAdminClient({ initialItems }: { initialItems: AudioPracticeItem[] }) {
  const [items, setItems] = useState<AudioPracticeItem[]>(initialItems)
  const [uploading, setUploading] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setUploading(true)
    setMsg('')
    setErr('')
    const formEl = e.currentTarget
    try {
      const fd = new FormData(formEl)
      const res = await fetch('/api/admin/audio', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setErr(data.message || 'Upload failed.')
        return
      }
      setItems(prev => [data.item, ...prev])
      setMsg('Audio practice uploaded to private audio-practices bucket.')
      formEl.reset()
    } catch {
      setErr('Network error while uploading.')
    } finally {
      setUploading(false)
    }
  }

  async function togglePublish(item: AudioPracticeItem) {
    setMsg('')
    setErr('')
    const res = await fetch('/api/admin/audio', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id, published: !item.published }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.ok) {
      setErr(data.message || 'Could not update status.')
      return
    }
    setItems(prev => prev.map(i => (i.id === item.id ? { ...i, published: !item.published } : i)))
  }

  async function removeItem(id: string) {
    if (!confirm('Permanently delete this audio practice and its stored file?')) return
    const res = await fetch('/api/admin/audio?id=' + encodeURIComponent(id), { method: 'DELETE' })
    const data = await res.json().catch(() => ({}))
    if (res.ok && data.ok) {
      setItems(prev => prev.filter(i => i.id !== id))
      setMsg('Deleted audio practice.')
    } else {
      setErr(data.message || 'Delete failed.')
    }
  }

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      <form
        onSubmit={handleUpload}
        style={{
          padding: 18,
          borderRadius: 10,
          border: '1px solid var(--line)',
          background: 'var(--surface)',
          display: 'grid',
          gap: 12,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 18 }}>Upload Human-Recorded Audio Practice</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          <label style={{ fontSize: 13 }}>
            Title *
            <input name="title" required maxLength={160} style={{ width: '100%', padding: 8, marginTop: 4 }} />
          </label>
          <label style={{ fontSize: 13 }}>
            Human narrator name *
            <input name="narratorName" required maxLength={120} placeholder="e.g. Gussy" style={{ width: '100%', padding: 8, marginTop: 4 }} />
          </label>
          <label style={{ fontSize: 13 }}>
            Practice kind
            <select name="kind" defaultValue="meditation" style={{ width: '100%', padding: 8, marginTop: 4 }}>
              {(Object.keys(AUDIO_KIND_LABELS) as AudioPracticeKind[]).map(k => (
                <option key={k} value={k}>{AUDIO_KIND_LABELS[k]}</option>
              ))}
            </select>
          </label>
          <label style={{ fontSize: 13 }}>
            Narrator role
            <select name="narratorRole" defaultValue="gussy_grymm" style={{ width: '100%', padding: 8, marginTop: 4 }}>
              <option value="gussy_grymm">Gussy &amp; Grymm</option>
              <option value="guild_member">Guild Member</option>
              <option value="ezine_contributor">eZine Contributor</option>
              <option value="guest">Guest</option>
            </select>
          </label>
          <label style={{ fontSize: 13 }}>
            Guild (optional)
            <input name="guildId" placeholder="e.g. guild--healer" style={{ width: '100%', padding: 8, marginTop: 4 }} />
          </label>
          <label style={{ fontSize: 13 }}>
            Sabbat (optional)
            <select name="sabbat" defaultValue="" style={{ width: '100%', padding: 8, marginTop: 4 }}>
              <option value="">None</option>
              {(Object.keys(SABBAT_LABELS) as SabbatKey[]).map(s => (
                <option key={s} value={s}>{SABBAT_LABELS[s]}</option>
              ))}
            </select>
          </label>
          <label style={{ fontSize: 13 }}>
            Duration (seconds, optional)
            <input name="durationSec" type="number" min={1} max={14400} placeholder="300" style={{ width: '100%', padding: 8, marginTop: 4 }} />
          </label>
          <label style={{ fontSize: 13 }}>
            Audio file (MP3/M4A/WAV/WebM/OGG, up to 100 MB) *
            <input name="file" type="file" required accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/webm,audio/ogg" style={{ width: '100%', marginTop: 6 }} />
          </label>
        </div>

        <label style={{ fontSize: 13 }}>
          Description
          <textarea name="description" rows={2} maxLength={2000} style={{ width: '100%', padding: 8, marginTop: 4 }} />
        </label>
        <label style={{ fontSize: 13 }}>
          Transcript / Accessibility Notes
          <textarea name="transcript" rows={3} style={{ width: '100%', padding: 8, marginTop: 4 }} />
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          <label style={{ fontSize: 13 }}>
            Music credit (if any)
            <input name="musicCredit" maxLength={300} placeholder="Unaccompanied voice" style={{ width: '100%', padding: 8, marginTop: 4 }} />
          </label>
          <label style={{ fontSize: 13 }}>
            Cultural care notice (optional)
            <input name="culturalCareNotice" maxLength={1000} style={{ width: '100%', padding: 8, marginTop: 4 }} />
          </label>
          <label style={{ fontSize: 13 }}>
            Admin consent note (optional, never shown to members)
            <input name="consentNote" maxLength={1000} style={{ width: '100%', padding: 8, marginTop: 4 }} />
          </label>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 14 }}>
          <label>
            <input type="checkbox" name="recordedByHuman" defaultChecked /> Confirmed recorded by a human voice (required to publish)
          </label>
          <label>
            <input type="checkbox" name="voicePrimary" defaultChecked /> Voice-primary track (ducks Sanctuary ambient audio)
          </label>
          <label>
            <input type="checkbox" name="published" /> Publish immediately to community library
          </label>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="submit"
            disabled={uploading}
            style={{ padding: '9px 18px', borderRadius: 6, border: 'none', background: 'var(--btn-bg)', color: 'var(--btn-fg)', cursor: 'pointer', fontWeight: 600 }}
          >
            {uploading ? 'Uploading…' : 'Upload Audio Practice'}
          </button>
          {msg && <span style={{ fontSize: 13, color: 'var(--accent)' }}>{msg}</span>}
          {err && <span style={{ fontSize: 13, color: 'var(--danger)' }}>{err}</span>}
        </div>
      </form>

      <section>
        <h2 style={{ fontSize: 18 }}>Library Tracks ({items.length})</h2>
        <div style={{ display: 'grid', gap: 10 }}>
          {items.map(item => (
            <div
              key={item.id}
              style={{
                padding: 14,
                borderRadius: 10,
                border: '1px solid var(--line)',
                background: 'var(--surface)',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <div>
                <strong>{item.title}</strong>{' '}
                <span style={{ fontSize: 12, color: item.published ? 'var(--accent)' : 'var(--muted)' }}>
                  [{item.published ? 'Published' : 'Draft'}]
                </span>
                <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                  {AUDIO_KIND_LABELS[item.kind]} · Narrator: {item.narratorName} · {formatDuration(item.durationSec)}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => togglePublish(item)}
                  style={{ padding: '5px 10px', fontSize: 13, cursor: 'pointer' }}
                >
                  {item.published ? 'Unpublish' : 'Publish'}
                </button>
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  style={{ padding: '5px 10px', fontSize: 13, color: 'var(--danger)', cursor: 'pointer' }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
