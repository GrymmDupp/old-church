// eZine flipbook manifest written by scripts/build-zine-flipbooks.mjs.
import manifest from '@/data/community/purple-door/zine-flipbooks.json'

export type FlipbookFile = {
  key: string; fileId: string | null; kind: 'pdf' | 'doc'; label: string; href: string
  status: 'ready' | 'coming-soon'; public: boolean; reason?: string
  pageCount?: number; cover?: string; pages?: string[]; bytes?: number
}
export type FlipbookIssue = {
  id: string; slug: string; title: string; edition: string; issueMonth: string; appReady: boolean
  status: 'ready' | 'coming-soon'; files: FlipbookFile[]
}
export const FLIPBOOK_ISSUES = (manifest as unknown as { issues: FlipbookIssue[] }).issues
export const flipbookBySlug = (slug: string) => FLIPBOOK_ISSUES.find(i => i.slug === slug)
export const readyFiles = (i: FlipbookIssue) => i.files.filter(f => f.status === 'ready' && f.pages?.length)
export const issueName = (i: FlipbookIssue) => i.edition || i.title
