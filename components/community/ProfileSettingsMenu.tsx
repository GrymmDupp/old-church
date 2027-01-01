'use client'

import { useEffect, useRef } from 'react'
import SignOut from '@/components/SignOut'
import AtmosphereToggle from '@/components/community/atmosphere/AtmosphereToggle'

export default function ProfileSettingsMenu({ shopHref, neutralInApp = false }: { shopHref?: string; neutralInApp?: boolean }) {
  const ref = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) ref.current.open = false
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && ref.current) ref.current.open = false
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  return (
    <details ref={ref} className="profile-settings">
      <summary aria-label="Profile and settings" title="Profile and settings">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
      </summary>
      <div className="profile-settings-menu" role="menu">
        <a href="/community/profile" role="menuitem">My Profile</a>
        {shopHref && (
          <a href={shopHref} role="menuitem" style={{ color: '#d4a496', fontWeight: 600 }}>Open your shop</a>
        )}
        <a href="/community/settings/privacy" role="menuitem">Broom-Closet Privacy</a>
        <a href="/community/settings/practice" role="menuitem">Font and color settings</a>
        <a href="/community/settings/reminders" role="menuitem">Reminders</a>
        <a href="/community/welcome?revisit=1" role="menuitem">Revisit the welcome entrance</a>
        <a href="/community/messages" role="menuitem" className="profile-phone-only">Messages</a>
        <div className="profile-phone-only profile-settings-atmosphere">
          <AtmosphereToggle neutralInApp={neutralInApp} />
        </div>
        <div className="profile-settings-signout">
          <SignOut />
        </div>
      </div>
    </details>
  )
}
