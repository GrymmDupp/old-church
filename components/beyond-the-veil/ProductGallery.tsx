'use client'

import { useState } from 'react'
import { btvPhotoSrcSet } from '@/lib/beyond-the-veil/photo-src'

export default function ProductGallery({ photos, title }: { photos: string[]; title: string }) {
  const [zoom, setZoom] = useState<string | null>(null)

  if (photos.length === 0) {
    return (
      <div className="btv-photo-placeholder">
        <span className="btv-photo-placeholder-title">Photo coming soon</span>
        <span className="btv-photo-placeholder-sub">Original maker photos will be uploaded here once confirmed.</span>
      </div>
    )
  }

  return (
    <div className="btv-gallery">
      <div className="btv-gallery-track" aria-label={title + ' photos'}>
        {photos.map((src, i) => (
          <button
            key={src + i}
            type="button"
            className="btv-gallery-slide"
            onClick={() => setZoom(src)}
            aria-label={'Open photo ' + (i + 1) + ' of ' + photos.length + ' full screen'}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} srcSet={btvPhotoSrcSet(src)} sizes={btvPhotoSrcSet(src) ? '(max-width: 800px) 94vw, 640px' : undefined} alt={title + (photos.length > 1 ? ' photo ' + (i + 1) : '')} />
          </button>
        ))}
      </div>
      {photos.length > 1 && <p className="btv-muted btv-gallery-hint">Swipe to see more photos. Tap a photo to see it larger.</p>}
      {photos.length === 1 && <p className="btv-muted btv-gallery-hint">Tap the photo to see it larger.</p>}

      {zoom && (
        <div className="btv-zoom" role="dialog" aria-modal="true" aria-label={title + ' photo'}>
          <button type="button" className="btv-zoom-close" onClick={() => setZoom(null)}>Close</button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt={title} />
        </div>
      )}
    </div>
  )
}
