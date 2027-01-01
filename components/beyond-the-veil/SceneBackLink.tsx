'use client'
import { createContext, useContext } from 'react'

export type BackToApp = { href: string; label: string; icon: string | null }
export const BackToAppContext = createContext<BackToApp | null>(null)

export default function SceneBackLink() {
  const back = useContext(BackToAppContext)
  if (!back) return null
  return (
    <a className="btv-scene-back" href={back.href}>
      {back.icon && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={back.icon} alt="" width={24} height={24} />
      )}
      <span>{back.label}</span>
    </a>
  )
}

export function BackToAppProvider({ value, children }: { value: BackToApp; children: React.ReactNode }) {
  return <BackToAppContext.Provider value={value}>{children}</BackToAppContext.Provider>
}
