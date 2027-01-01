'use client'
import { useState } from 'react'
import { GUILD_POST_GUILDS, guildPostGuildName } from '@/lib/community/guild-posts'
import {
  HEARTH_PHOTO_ACCEPT,
  WHEEL_TAGS,
  memberHandle,
  memberLabel,
  memberProfileHref,
  relativeTime,
  type HearthPost,
} from '@/lib/community/social'
import { optimizeForagingPhoto } from '@/components/community/ForagingPhotos'
import ReactionBar from './ReactionBar'
import CommentThread from './CommentThread'
import FlagButton from './FlagButton'

export default function HearthFeedClient({
  initialPosts,
  currentUserId,
  isAdmin = false,
  isMuted = false,
  lockedGuildSlug = '',
  showFilters = true,
  composerHeading,
  composerPlaceholder = 'Share an update, question, altar moment, garden find, or craft project with your neighbors…',
}: {
  initialPosts: HearthPost[]
  currentUserId?: string | null
  isAdmin?: boolean
  isMuted?: boolean
  lockedGuildSlug?: string
  showFilters?: boolean
  composerHeading?: string
  composerPlaceholder?: string
}) {
  const [posts, setPosts] = useState<HearthPost[]>(initialPosts)
  const [body, setBody] = useState('')
  const [guildSlug, setGuildSlug] = useState(lockedGuildSlug)
  const [wheelTag, setWheelTag] = useState('')
  const [imagePath, setImagePath] = useState<string | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [filterGuild, setFilterGuild] = useState(lockedGuildSlug)
  const [filterWheel, setFilterWheel] = useState('')
  const [filtering, setFiltering] = useState(false)

  async function onPickPhoto(file: File | null) {
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const optimized = await optimizeForagingPhoto(file)
      const fd = new FormData()
      fd.append('file', optimized, file.name || 'photo.jpg')
      const res = await fetch('/api/community/hearth/photos', { method: 'POST', body: fd })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setError(data.message || 'Could not upload photo.')
      } else {
        setImagePath(data.path)
        setImagePreview(data.url || URL.createObjectURL(optimized))
      }
    } catch {
      setError('Photo upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  async function submitPost(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !body.trim()) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/community/hearth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body,
          guildSlug: (lockedGuildSlug || guildSlug) || null,
          wheelTag: wheelTag || null,
          imagePath,
          sourceKind: 'manual',
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        setError(data.message || 'Could not share post.')
      } else {
        setPosts(prev => [data.post, ...prev])
        setBody('')
        if (!lockedGuildSlug) setGuildSlug('')
        setWheelTag('')
        setImagePath(null)
        setImagePreview(null)
      }
    } catch {
      setError('We couldn’t share this post right now. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function applyFilter(nextGuild: string, nextWheel: string) {
    setFilterGuild(nextGuild)
    setFilterWheel(nextWheel)
    setFiltering(true)
    try {
      const qs = new URLSearchParams()
      if (nextGuild) qs.set('guild', nextGuild)
      if (nextWheel) qs.set('wheel', nextWheel)
      const res = await fetch('/api/community/hearth?' + qs.toString())
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.ok && Array.isArray(data.posts)) {
        setPosts(data.posts)
      }
    } finally {
      setFiltering(false)
    }
  }

  async function deletePost(id: string) {
    const res = await fetch('/api/community/hearth/' + encodeURIComponent(id), { method: 'DELETE' })
    if (res.ok) setPosts(prev => prev.filter(p => p.id !== id))
  }

  const fieldStyle: React.CSSProperties = {
    background: '#2a1531',
    color: '#fcf4f3',
    border: '1px solid rgba(212, 164, 150, 0.35)',
    borderRadius: 8,
    padding: '8px 10px',
    fontSize: 14,
    fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
  }

  return (
    <div style={{ display: 'grid', gap: 18, fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}>
      {isMuted ? (
        <div style={{ padding: 14, borderRadius: 10, background: '#2a1531', border: '1px solid #d4a496', color: '#d4a496', fontSize: 14 }}>
          Your posting access is temporarily paused. Please reach out to Gussy &amp; Grymm if you have any questions.
        </div>
      ) : (
        <form
          onSubmit={submitPost}
          style={{
            padding: 16,
            borderRadius: 12,
            background: '#2a1531',
            border: '1px solid rgba(212, 164, 150, 0.35)',
            display: 'grid',
            gap: 10,
          }}
        >
          {composerHeading && (
            <h3 style={{ margin: 0, fontFamily: 'var(--font-display, "Almendra Display", Georgia, serif)', fontSize: 22, color: '#fcf4f3' }}>
              {composerHeading}
            </h3>
          )}
          <textarea
            value={body}
            onChange={e => setBody(e.target.value)}
            maxLength={3000}
            rows={3}
            placeholder={composerPlaceholder}
            style={{ ...fieldStyle, width: '100%', resize: 'vertical' }}
          />
          {imagePreview && (
            <div style={{ position: 'relative', display: 'inline-block', maxWidth: 240 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imagePreview} alt="Upload preview" style={{ width: '100%', borderRadius: 8, border: '1px solid #8f5b52', display: 'block' }} />
              <button
                type="button"
                onClick={() => { setImagePath(null); setImagePreview(null) }}
                aria-label="Remove photo"
                style={{ position: 'absolute', top: 6, right: 6, background: '#8f5b52', color: '#fcf4f3', border: 'none', borderRadius: 999, width: 24, height: 24, cursor: 'pointer' }}
              >
                ×
              </button>
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <label style={{ ...fieldStyle, padding: '6px 10px', fontSize: 13, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span aria-hidden="true">📷</span>
                <span>{uploading ? 'Removing location details and uploading your photo…' : 'Add photo'}</span>
                <input
                  type="file"
                  accept={HEARTH_PHOTO_ACCEPT}
                  disabled={uploading}
                  onChange={e => onPickPhoto(e.target.files?.[0] ?? null)}
                  style={{ display: 'none' }}
                />
              </label>
              {!lockedGuildSlug && (
                <select value={guildSlug} onChange={e => setGuildSlug(e.target.value)} aria-label="Guild tag" style={{ ...fieldStyle, padding: '6px 10px', fontSize: 13 }}>
                  <option value="">All Hearth (no guild)</option>
                  {GUILD_POST_GUILDS.map(g => <option key={g.slug} value={g.slug}>{g.name} Guild</option>)}
                </select>
              )}
              <select value={wheelTag} onChange={e => setWheelTag(e.target.value)} aria-label="Wheel or theme tag" style={{ ...fieldStyle, padding: '6px 10px', fontSize: 13 }}>
                <option value="">No theme tag</option>
                {WHEEL_TAGS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <button
              type="submit"
              disabled={busy || uploading || !body.trim()}
              style={{
                background: '#8f5b52',
                color: '#fcf4f3',
                border: 'none',
                borderRadius: 8,
                padding: '8px 18px',
                fontSize: 14,
                fontWeight: 600,
                cursor: busy || uploading || !body.trim() ? 'default' : 'pointer',
                opacity: busy || uploading || !body.trim() ? 0.6 : 1,
                fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
              }}
            >
              {busy ? 'Sharing…' : 'Share to the Hearth'}
            </button>
          </div>
          <p style={{ margin: 0, fontSize: 12, color: '#cbbdd0' }}>
            We automatically remove location details from photos before saving them. Your Book of Shadows and Foraging Log stay private unless you choose to share something.
          </p>
          {error && <p role="alert" style={{ margin: 0, color: '#f2a69c', fontSize: 13 }}>{error}</p>}
        </form>
      )}

      {showFilters && !lockedGuildSlug && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <select
            value={filterGuild}
            onChange={e => applyFilter(e.target.value, filterWheel)}
            aria-label="Filter by guild"
            style={{ ...fieldStyle, padding: '6px 10px', fontSize: 13 }}
          >
            <option value="">All Guilds</option>
            {GUILD_POST_GUILDS.map(g => <option key={g.slug} value={g.slug}>{g.name} Guild</option>)}
          </select>
          <select
            value={filterWheel}
            onChange={e => applyFilter(filterGuild, e.target.value)}
            aria-label="Filter by Wheel theme"
            style={{ ...fieldStyle, padding: '6px 10px', fontSize: 13 }}
          >
            <option value="">All Wheel Themes</option>
            {WHEEL_TAGS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          {(filterGuild || filterWheel) && (
            <button
              type="button"
              onClick={() => applyFilter('', '')}
              style={{ background: 'transparent', border: 'none', color: '#d4a496', fontSize: 13, cursor: 'pointer', fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}
            >
              Clear filters
            </button>
          )}
          {filtering && <span style={{ fontSize: 12, color: '#cbbdd0' }}>Updating…</span>}
        </div>
      )}

      {posts.length === 0 ? (
        <div style={{ padding: 22, borderRadius: 12, background: '#2a1531', border: '1px solid rgba(212, 164, 150, 0.25)', color: '#cbbdd0', textAlign: 'center' }}>
          {lockedGuildSlug
            ? 'This Guild Hall is quiet for now. Share a thought or question to start the first conversation.'
            : 'The Hearth is quiet right now. Pull up a chair and share the first post.'}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {posts.map(p => {
            const canDelete = Boolean(isAdmin || (currentUserId && p.userId === currentUserId))
            return (
              <article
                key={p.id}
                id={p.id}
                style={{
                  scrollMarginTop: 100,
                  padding: 16,
                  borderRadius: 12,
                  background: '#2a1531',
                  border: '1px solid rgba(212, 164, 150, 0.28)',
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <a
                      href={memberProfileHref(p.author)}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 999,
                        background: '#36203e',
                        border: '1px solid rgba(212, 164, 150, 0.45)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 18,
                        textDecoration: 'none',
                      }}
                      aria-hidden="true"
                    >
                      {p.author?.avatarSigil || '🕯️'}
                    </a>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                        <a href={memberProfileHref(p.author)} style={{ color: '#fcf4f3', fontWeight: 600, textDecoration: 'none', fontSize: 15 }}>
                          {memberLabel(p.author)}
                        </a>
                        {memberHandle(p.author) && (
                          <span style={{ color: '#d4a496', fontSize: 13 }}>{memberHandle(p.author)}</span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: '#cbbdd0' }}>
                        {relativeTime(p.createdAt)}
                        {p.sourceKind === 'divination' && ' · Shared draw'}
                        {p.sourceKind === 'foraging' && ' · Shared sighting (no location)'}
                        {p.status === 'hidden' && (
                          <span style={{ marginLeft: 8, color: '#f2a69c', border: '1px solid #f2a69c', borderRadius: 999, padding: '1px 6px', fontSize: 11 }}>Hidden</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {p.guildSlug && (
                      <a
                        href={'/community/guilds/' + p.guildSlug}
                        style={{ fontSize: 12, color: '#fcf4f3', background: '#36203e', border: '1px solid rgba(212, 164, 150, 0.35)', borderRadius: 999, padding: '2px 9px', textDecoration: 'none' }}
                      >
                        {guildPostGuildName(p.guildSlug)} Guild
                      </a>
                    )}
                    {p.wheelTag && (
                      <span style={{ fontSize: 12, color: '#d4a496', background: 'rgba(143, 91, 82, 0.22)', border: '1px solid rgba(212, 164, 150, 0.35)', borderRadius: 999, padding: '2px 9px' }}>
                        {p.wheelTag}
                      </span>
                    )}
                  </div>
                </div>

                {p.sourceMeta && typeof p.sourceMeta.label === 'string' && (
                  <div style={{ padding: '8px 12px', borderRadius: 8, background: '#1e0c23', border: '1px solid rgba(212, 164, 150, 0.28)', fontSize: 13, color: '#d4a496' }}>
                    <strong>{String(p.sourceMeta.label)}</strong>
                    {typeof p.sourceMeta.detail === 'string' && <span style={{ color: '#cbbdd0' }}> — {String(p.sourceMeta.detail)}</span>}
                  </div>
                )}

                <p style={{ margin: 0, color: '#fcf4f3', fontSize: 15, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
                  {p.body}
                </p>

                {p.imageUrl && (
                  <div style={{ maxWidth: 560 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.imageUrl}
                      alt="Shared community photo"
                      loading="lazy"
                      style={{ width: '100%', height: 'auto', maxHeight: 460, objectFit: 'cover', borderRadius: 10, border: '1px solid rgba(212, 164, 150, 0.25)' }}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
                  <ReactionBar
                    targetType="hearth_post"
                    targetId={p.id}
                    targetOwnerId={p.userId}
                    href={'/community/hearth#' + p.id}
                    initial={p.reactions}
                  />
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => deletePost(p.id)}
                        style={{ background: 'transparent', border: 'none', color: '#f2a69c', fontSize: 12, cursor: 'pointer', fontFamily: 'var(--font-body, Newsreader, Georgia, serif)' }}
                      >
                        Delete
                      </button>
                    )}
                    <FlagButton targetType="hearth_post" targetId={p.id} />
                  </div>
                </div>

                <CommentThread
                  targetType="hearth_post"
                  targetId={p.id}
                  targetOwnerId={p.userId}
                  href={'/community/hearth#' + p.id}
                  currentUserId={currentUserId}
                  isAdmin={isAdmin}
                  initialCount={p.commentCount}
                />
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
