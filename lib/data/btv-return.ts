import 'server-only'
import { cookies } from 'next/headers'
import { createServiceSupabase } from '@/lib/supabase/server'
import { HOME_SCREEN_VARIANTS, resolveHomeScreenStyle } from '@/lib/community/pwa'
import type { BackToApp } from '@/components/beyond-the-veil/SceneBackLink'

export async function getBackToApp(userId: string | null): Promise<BackToApp> {
  const normal: BackToApp = {
    href: userId ? '/community/today' : '/',
    label: 'Back to the Purple Door',
    icon: '/pwa/icons/pd-192.png',
  };
  if (!userId) return normal;

  const sb = createServiceSupabase();
  const result = sb
    ? await sb.from('member_privacy_settings').select('neutral_in_app, home_screen_style').eq('user_id', userId).maybeSingle()
    : null;

  let neutral = Boolean(result?.data?.neutral_in_app) || Boolean(result?.error) || !sb;
  if (!neutral) return normal;

  const selected = resolveHomeScreenStyle(
    (result?.data?.home_screen_style as string | null) ?? cookies().get('pd_hs')?.value
  );
  const variant = selected.neutral ? selected : HOME_SCREEN_VARIANTS.field_notes;
  return {
    href: '/community/today',
    label: 'Back to ' + variant.name,
    icon: '/pwa/icons/' + variant.iconPrefix + '-192.png',
  };
}
