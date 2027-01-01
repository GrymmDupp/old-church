'use client'
import { formatSafetyReasons } from '@/lib/community/minor-safety-check'

export default function MinorSafetyWarning({
  reasons,
  onChangeIt,
  onPostAnyway,
  busy = false,
}: {
  reasons: string[]
  onChangeIt: () => void
  onPostAnyway: () => void
  busy?: boolean
}) {
  return (
    <div
      role="alertdialog"
      aria-labelledby="minor-safety-heading"
      aria-describedby="minor-safety-body"
      style={{
        marginTop: 10,
        padding: '14px 16px',
        borderRadius: 12,
        border: '1px solid #c9927c',
        background: 'rgba(184, 114, 86, 0.14)',
        color: '#f2e8eb',
      }}
    >
      <h3
        id="minor-safety-heading"
        style={{
          margin: '0 0 6px',
          fontFamily: "'Almendra Display', Georgia, serif",
          fontSize: 20,
          fontWeight: 400,
          color: '#e5b8a8',
        }}
      >
        Quick safety check
      </h3>
      <p
        id="minor-safety-body"
        style={{
          margin: '0 0 12px',
          fontFamily: "'Newsreader', Georgia, serif",
          fontSize: 15,
          lineHeight: 1.5,
        }}
      >
        It looks like your message might include {formatSafetyReasons(reasons)}. To help keep you safe, we recommend keeping phone numbers, addresses, emails, and school names private.
      </p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={onChangeIt}
          disabled={busy}
          style={{
            padding: '8px 16px',
            borderRadius: 8,
            border: '1px solid #d4a496',
            background: '#b87256',
            color: '#fff',
            fontFamily: "'Newsreader', Georgia, serif",
            fontSize: 15,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Change it
        </button>
        <button
          type="button"
          onClick={onPostAnyway}
          disabled={busy}
          style={{
            padding: '8px 16px',
            borderRadius: 8,
            border: '1px solid rgba(212, 164, 150, 0.45)',
            background: 'transparent',
            color: '#f2e8eb',
            fontFamily: "'Newsreader', Georgia, serif",
            fontSize: 15,
            cursor: 'pointer',
          }}
        >
          {busy ? 'Posting…' : 'Post anyway'}
        </button>
      </div>
    </div>
  )
}
