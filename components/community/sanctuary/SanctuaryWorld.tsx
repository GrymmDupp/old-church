'use client'

import { useEffect } from 'react'
import type { LivingSkyData } from '@/lib/community/living-sky'
import { useWorldQuiet } from '@/components/community/sky/useWorldQuiet'
import '@/components/community/sky/living-sky.css'
import './sanctuary-world.css'

export default function SanctuaryWorld({ sky }: { sky: LivingSkyData }) {
  const quiet = useWorldQuiet(sky.effectsAllowed)
  const frost = sky.frost && !quiet
  const hearth = sky.hearth && !quiet
  const fog = sky.fog && !quiet
  const fireflies = sky.fireflies && !quiet
  const leaves = sky.leaves && !quiet

  useEffect(() => {
    const room = document.querySelector('.pd-room')
    if (!room) return
    room.classList.toggle('has-world-frost', frost)
    return () => room.classList.remove('has-world-frost')
  }, [frost])

  if (quiet || (!frost && !hearth && !fog && !fireflies && !leaves)) return null

  return (
    <div
      className="sanctuary-world"
      aria-hidden="true"
      data-frost={frost ? 'true' : 'false'}
      data-hearth={hearth ? 'true' : 'false'}
    >
      {frost && <div className="world-frost" />}
      {hearth && <div className="world-hearth" />}
      {fog && <div className="world-fog"><span /><span /></div>}
      {fireflies && (
        <div className="world-fireflies">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} style={{ left: (8 + i * 11) + '%', top: (62 + (i % 3) * 8) + '%', animationDelay: (i * 0.7) + 's' }} />
          ))}
        </div>
      )}
      {leaves && (
        <div className="world-leaves">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} style={{ left: (6 + i * 15) + '%', animationDelay: (i * 1.3) + 's', animationDuration: (9 + i) + 's' }} />
          ))}
        </div>
      )}
    </div>
  )
}
