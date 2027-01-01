import 'server-only'
import { getSession } from '@/lib/auth/session'

export const LIVING_PREVIEW_PATH = '/community/codex/preview/living-page'

export async function livingPreviewAccess() {
  const session = await getSession()
  if (!session) return 'signed_out' as const
  return session.role === 'admin' ? 'allowed' as const : 'denied' as const
}
