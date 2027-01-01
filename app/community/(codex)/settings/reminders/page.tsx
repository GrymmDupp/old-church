import { page, H1, muted, link } from '@/components/community/ui'
import { getReminderPrefs, listPushSubscriptions } from '@/lib/data/reminders'
import { getPrivacySettings } from '@/lib/data/pagan-features'
import RemindersClient from '@/components/community/RemindersClient'

export const dynamic = 'force-dynamic'

export default async function CommunityRemindersSettingsPage() {
  const [prefs, privacy, subs] = await Promise.all([
    getReminderPrefs(),
    getPrivacySettings(),
    listPushSubscriptions(),
  ])

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community" style={link}>Community Home</a> / <a href="/community/settings/practice" style={link}>Settings</a> / Moon &amp; Sabbat Reminders
      </p>
      <H1>Opt-In Moon &amp; Sabbat Reminders</H1>
      <p style={muted}>
        If you’d like, we can send you gentle reminders for full and new moons, the eight seasonal festivals in either hemisphere, and the Wheel of the Week. Respects your{' '}
        <a href="/community/settings/privacy" style={link}>Broom-Closet Privacy</a> discreet wording setting.
      </p>

      <RemindersClient
        initialPrefs={prefs}
        initialDiscreet={privacy.discreetNotifications}
        initialSubscriptions={subs}
        vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null}
      />
    </main>
  )
}
