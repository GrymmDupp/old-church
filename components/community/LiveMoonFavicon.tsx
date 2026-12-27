'use client'
import { useEffect } from 'react'
import { getSkySnapshot } from '@/lib/community/sky'
import type { HomeScreenStyle } from '@/lib/data/pagan-features'

// Draws today's moon phase onto a 64x64 canvas and updates <link rel="icon">.
// Strictly respects Broom-Closet Privacy: skipped whenever neutralInApp is on or homeScreenStyle is a neutral disguise.
export default function LiveMoonFavicon({
  neutralInApp = false,
  homeScreenStyle = 'purple_door',
}: {
  neutralInApp?: boolean
  homeScreenStyle?: HomeScreenStyle
}) {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return
    if (neutralInApp || homeScreenStyle !== 'purple_door') return

    try {
      const sky = getSkySnapshot(new Date())
      const canvas = document.createElement('canvas')
      canvas.width = 64
      canvas.height = 64
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      // Deep Codex night-sky backdrop
      ctx.fillStyle = '#120f1a'
      ctx.beginPath()
      ctx.arc(32, 32, 30, 0, Math.PI * 2)
      ctx.fill()

      // Subtle rose copper rim
      ctx.strokeStyle = '#d4a496'
      ctx.lineWidth = 2
      ctx.stroke()

      // Draw moon disc clipped to inner circle
      const r = 21
      ctx.save()
      ctx.beginPath()
      ctx.arc(32, 32, r, 0, Math.PI * 2)
      ctx.clip()

      // Unlit side
      ctx.fillStyle = '#241e33'
      ctx.fillRect(32 - r, 32 - r, r * 2, r * 2)

      // Lit portion using synodic age (0 = new, 0.5 = full)
      const waxing = sky.moon.waxing
      const illum = sky.moon.illuminationPct / 100

      ctx.fillStyle = '#f2d388'
      if (illum > 0.02) {
        // Right half for waxing, left half for waning
        ctx.beginPath()
        ctx.arc(32, 32, r, waxing ? -Math.PI / 2 : Math.PI / 2, waxing ? Math.PI / 2 : (Math.PI * 3) / 2)
        ctx.fill()

        // Terminator ellipse
        const k = Math.abs(2 * illum - 1)
        ctx.fillStyle = illum >= 0.5 ? '#f2d388' : '#241e33'
        ctx.beginPath()
        ctx.ellipse(32, 32, Math.max(0.5, r * k), r, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()

      const dataUrl = canvas.toDataURL('image/png')
      let linkEl = document.querySelector<HTMLLinkElement>('link[rel="icon"][data-pd-moon="1"]')
      if (!linkEl) {
        linkEl = document.createElement('link')
        linkEl.rel = 'icon'
        linkEl.type = 'image/png'
        linkEl.setAttribute('data-pd-moon', '1')
        document.head.appendChild(linkEl)
      }
      linkEl.href = dataUrl
    } catch {
      // Non-fatal on browsers without canvas favicon support
    }
  }, [neutralInApp, homeScreenStyle])

  return null
}
