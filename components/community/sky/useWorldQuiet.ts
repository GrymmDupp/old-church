'use client'

import { useEffect, useState } from 'react'

function saveDataOn() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return Boolean(connection?.saveData)
}

function motionOff() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true
  return !!document.querySelector('[data-reduce-motion="true"]')
}

/** True when decorative world effects must stay off. */
export function useWorldQuiet(effectsAllowed: boolean) {
  const [quiet, setQuiet] = useState(true)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const update = () => setQuiet(!effectsAllowed || motionOff() || saveDataOn())
    update()
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    mq.addEventListener?.('change', update)
    const obs = new MutationObserver(update)
    const host = document.querySelector('[data-reduce-motion]')
    if (host) obs.observe(host, { attributes: true, attributeFilter: ['data-reduce-motion'] })
    const onHide = () => setHidden(true)
    window.addEventListener('pd:quick-hide', onHide)
    return () => {
      mq.removeEventListener?.('change', update)
      obs.disconnect()
      window.removeEventListener('pd:quick-hide', onHide)
    }
  }, [effectsAllowed])

  return quiet || hidden
}
