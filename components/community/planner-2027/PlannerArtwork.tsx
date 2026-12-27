'use client'

import { useState } from 'react'
import type { MoonPhaseGuideItem } from '@/lib/planner-2027/types'

/**
 * Drop-in artwork image that displays a real asset from /public/planner-2027/*
 * once extracted from Canva, and gracefully falls back to Hearth Copper vector
 * artwork when the file is not yet present.
 */
export function DropInImage({
  src,
  alt,
  className,
  style,
  fallback,
}: {
  src?: string
  alt: string
  className?: string
  style?: React.CSSProperties
  fallback: React.ReactNode
}) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) return <>{fallback}</>
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      style={style}
      onError={() => setFailed(true)}
    />
  )
}

/** Hearth Copper & Plum SVG moon phase medallion (fallback for Gussy's extracted moon graphics). */
export function MoonPhaseMedallion({
  phase,
  size = 56,
  imagePath,
}: {
  phase: MoonPhaseGuideItem['key']
  size?: number
  imagePath?: string
}) {
  const copper = '#d4a496'
  const clay = '#8f5b52'
  const deep = '#1e0c23'
  const ivory = '#fcf4f3'

  const renderInner = () => {
    switch (phase) {
      case 'new':
        return <circle cx="32" cy="32" r="22" fill={deep} stroke={copper} strokeWidth="2" strokeDasharray="3 3" />
      case 'full':
        return <circle cx="32" cy="32" r="22" fill={ivory} stroke={copper} strokeWidth="2" />
      case 'first_quarter':
        return (
          <>
            <circle cx="32" cy="32" r="22" fill={deep} stroke={copper} strokeWidth="1.8" />
            <path d="M32 10 A22 22 0 0 1 32 54 Z" fill={ivory} />
          </>
        )
      case 'last_quarter':
        return (
          <>
            <circle cx="32" cy="32" r="22" fill={deep} stroke={copper} strokeWidth="1.8" />
            <path d="M32 10 A22 22 0 0 0 32 54 Z" fill={ivory} />
          </>
        )
      case 'waxing_crescent':
        return (
          <>
            <circle cx="32" cy="32" r="22" fill={deep} stroke={copper} strokeWidth="1.8" />
            <path d="M32 10 A22 22 0 0 1 32 54 A12 22 0 0 0 32 10 Z" fill={copper} />
          </>
        )
      case 'waning_crescent':
        return (
          <>
            <circle cx="32" cy="32" r="22" fill={deep} stroke={copper} strokeWidth="1.8" />
            <path d="M32 10 A22 22 0 0 0 32 54 A12 22 0 0 1 32 10 Z" fill={copper} />
          </>
        )
      case 'waxing_gibbous':
        return (
          <>
            <circle cx="32" cy="32" r="22" fill={deep} stroke={copper} strokeWidth="1.8" />
            <path d="M32 10 A22 22 0 0 1 32 54 A11 22 0 0 1 32 10 Z" fill={ivory} />
          </>
        )
      case 'waning_gibbous':
        return (
          <>
            <circle cx="32" cy="32" r="22" fill={deep} stroke={copper} strokeWidth="1.8" />
            <path d="M32 10 A22 22 0 0 0 32 54 A11 22 0 0 0 32 10 Z" fill={ivory} />
          </>
        )
    }
  }

  return (
    <DropInImage
      src={imagePath}
      alt={phase.replace(/_/g, ' ')}
      style={{ width: size, height: size, objectFit: 'contain', borderRadius: '50%' }}
      fallback={
        <svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          aria-hidden="true"
          style={{
            flexShrink: 0,
            filter: 'drop-shadow(0 2px 10px rgba(212, 164, 150, 0.25))',
          }}
        >
          <circle cx="32" cy="32" r="29" fill="none" stroke={clay} strokeOpacity="0.45" strokeWidth="1" />
          {renderInner()}
        </svg>
      }
    />
  )
}

/** Hearth Copper wax-seal emblem for the Day 1 -> Day 366 Letter to Self. */
export function WaxSealEmblem({ size = 84, imagePath }: { size?: number; imagePath?: string }) {
  return (
    <DropInImage
      src={imagePath}
      alt="Hearth Copper wax seal"
      style={{ width: size, height: size, objectFit: 'contain' }}
      fallback={
        <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden="true">
          <defs>
            <radialGradient id="pdSealGrad" cx="35%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#d4a496" />
              <stop offset="55%" stopColor="#8f5b52" />
              <stop offset="100%" stopColor="#5a342f" />
            </radialGradient>
          </defs>
          <path
            d="M48 6 C58 5 64 12 72 15 C81 18 89 27 89 37 C89 47 93 56 86 65 C81 73 74 82 63 86 C54 89 42 91 33 85 C24 80 12 74 9 63 C6 54 7 42 11 33 C15 23 23 14 33 10 C38 8 43 6 48 6 Z"
            fill="url(#pdSealGrad)"
            stroke="#e8c3b8"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          <circle cx="48" cy="48" r="27" fill="none" stroke="#fcf4f3" strokeOpacity="0.55" strokeWidth="1.4" />
          <path
            d="M52 29 A19 19 0 1 0 52 67 A14 19 0 1 1 52 29 Z"
            fill="#fcf4f3"
            fillOpacity="0.9"
          />
          <circle cx="57" cy="48" r="2.6" fill="#fcf4f3" />
        </svg>
      }
    />
  )
}
