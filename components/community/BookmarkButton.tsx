import { toggleBookmarkAction } from '@/app/community/(codex)/pagan-actions'
import type { BookmarkKind } from '@/lib/data/pagan-features'

export default function BookmarkButton({
  targetKind,
  targetId,
  saved,
  returnTo,
  signedIn = true,
}: {
  targetKind: BookmarkKind
  targetId: string
  saved: boolean
  returnTo: string
  signedIn?: boolean
}) {
  if (!signedIn) {
    return (
      <a href="/login" style={{ fontSize: 13, color: 'var(--muted)' }}>
        Sign in to save to your Book of Shadows
      </a>
    )
  }
  return (
    <form action={toggleBookmarkAction} style={{ display: 'inline-block' }}>
      <input type="hidden" name="targetKind" value={targetKind} />
      <input type="hidden" name="targetId" value={targetId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <button
        type="submit"
        aria-pressed={saved}
        style={{
          background: saved ? 'var(--accent)' : 'var(--surface)',
          color: saved ? 'var(--bg)' : 'var(--accent)',
          border: '1px solid var(--accent)',
          borderRadius: 'var(--radius)',
          padding: '6px 12px',
          fontSize: 13,
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        {saved ? '★ Saved in Book of Shadows' : '☆ Save to Book of Shadows'}
      </button>
    </form>
  )
}
