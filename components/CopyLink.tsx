'use client'
import { useEffect, useState } from 'react'

/** Shows a share link on this site's own origin with a Copy button. */
export default function CopyLink({ path, label, helper }: { path: string; label: string; helper: string }) {
  const [url, setUrl] = useState(path)
  const [copied, setCopied] = useState(false)
  useEffect(() => { setUrl(window.location.origin + path) }, [path])
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ fontWeight: 600, display: 'block' }}>{label}</label>
      <div style={{ display: 'flex', gap: 8, margin: '4px 0' }}>
        <input readOnly value={url} onFocus={e => e.currentTarget.select()} aria-label={label} style={{ flex: 1, padding: 9, border: '1px solid var(--line)', borderRadius: 'var(--radius)', fontFamily: 'monospace', fontSize: 13, background: 'var(--surface)' }} />
        <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { setCopied(false) } }}
          style={{ background: 'var(--btn-bg)', color: 'var(--btn-fg)', border: 'none', borderRadius: 'var(--radius)', padding: '9px 16px', cursor: 'pointer', fontFamily: 'inherit' }}>
          {copied ? 'Copied' : 'Copy'}
        </button>
        <a href={path} target="_blank" rel="noreferrer" style={{ alignSelf: 'center', color: 'var(--accent)' }}>Open</a>
      </div>
      <div style={{ fontSize: 13, color: 'var(--muted)' }}>{helper}</div>
    </div>
  )
}
