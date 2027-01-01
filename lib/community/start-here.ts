import 'server-only'
import raw from '@/data/community/purple-door/source/Start_Here_Guide.json'

export interface StartHereCallout {
  type: 'note' | 'warning' | 'care' | string
  text: string
}

export interface StartHereLink {
  kind: string
  label: string
  app_href?: string
  href?: string
  entry_id?: string
}

export interface StartHereSection {
  id: string
  order: number
  title: string
  status?: string
  body: string[]
  callouts?: StartHereCallout[]
  links?: StartHereLink[]
}

export interface StartHereGuide {
  id: string
  route: string
  title: string
  subtitle: string
  status?: string
  audience?: string
  generated?: string
  sections: StartHereSection[]
}

export const START_HERE_GUIDE = raw as unknown as StartHereGuide
