import { page, H1, H2, Card, muted, link, btn, card } from '@/components/community/ui'
import { getPrivacySettings } from '@/lib/data/pagan-features'
import { HOME_SCREEN_VARIANTS, type HomeScreenStyleKey } from '@/lib/community/pwa'
import { savePrivacyAction } from '../../pagan-actions'
import { getPrivacyLockSettings } from '@/lib/data/bos'
import PrivacyLockSettings from '@/components/community/PrivacyLockSettings'

export const dynamic = 'force-dynamic'

const STYLES: HomeScreenStyleKey[] = ['purple_door', 'field_notes', 'botanical_journal', 'quiet_notes']

export default async function PrivacySettingsPage({ searchParams }: { searchParams: { saved?: string; error?: string } }) {
  const [settings, lockSettings] = await Promise.all([getPrivacySettings(), getPrivacyLockSettings()])

  return (
    <main style={page}>
      <p style={muted}><a href="/community" style={link}>Community Home</a> / Broom-Closet Privacy</p>
      <H1>Broom-Closet Privacy &amp; App Appearance</H1>
      <p style={{ ...muted, fontSize: 14 }}>Looking for Full Moon, New Moon, or Sabbat notifications with discreet wording? <a href="/community/settings/reminders" style={link}>Opt-In Moon &amp; Sabbat Reminders →</a></p>
      <p style={muted}>
        Every option here is opt-in, reversible, and stored privately under your own account (never visible to other members or admins).
      </p>

      {searchParams.saved ? (
        <Card style={{ borderColor: 'var(--accent)', background: 'var(--raised)' }}>
          Privacy preferences saved. Your browser’s home-screen manifest cookie has been updated.
        </Card>
      ) : null}
      {searchParams.error ? (
        <Card style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
          {searchParams.error}
        </Card>
      ) : null}

      <form action={savePrivacyAction} style={{ ...card, display: 'grid', gap: 16 }}>
        <div>
          <H2>Home-screen name &amp; icon</H2>
          <p style={{ ...muted, marginTop: 4 }}>
            Choose how the app appears when added to your phone or desktop home screen. Pick your preferred style <strong>before</strong> installing; changing it later may require removing and re-adding the shortcut on some phones.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {STYLES.map(key => {
              const v = HOME_SCREEN_VARIANTS[key]
              return (
                <label
                  key={key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 12px',
                    borderRadius: 'var(--radius)',
                    border: '1px solid ' + (settings.homeScreenStyle === key ? 'var(--accent)' : 'var(--line)'),
                    background: 'var(--raised)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="homeScreenStyle"
                    value={key}
                    defaultChecked={settings.homeScreenStyle === key}
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/pwa/icons/${v.iconPrefix}-192.png`}
                    alt=""
                    width={40}
                    height={40}
                    style={{ borderRadius: 8, border: '1px solid var(--line)' }}
                  />
                  <span>
                    <strong style={{ display: 'block', fontSize: 14 }}>{v.shortName}</strong>
                    <span style={{ fontSize: 12, color: 'var(--muted)' }}>{v.label}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </div>

        <div style={{ display: 'grid', gap: 10 }}>
          <H2>Screen &amp; notification privacy</H2>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 14 }}>
            <input type="checkbox" name="neutralInApp" defaultChecked={settings.neutralInApp} style={{ marginTop: 3 }} />
            <span>
              <strong>Neutral look inside the app</strong> — replaces the top bar title with your chosen neutral name (Compendium content stays unchanged).
            </span>
          </label>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 14 }}>
            <input type="checkbox" name="quickHideEnabled" defaultChecked={settings.quickHideEnabled} style={{ marginTop: 3 }} />
            <span>
              <strong>Highlight Quick-Hide</strong> — tap <em>Quick-Hide</em> in the top bar (or press <code>Esc</code> twice, or <code>Ctrl/Cmd + .</code>) to switch immediately to a plain Field Notes cover and pause any audio.
            </span>
          </label>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 14 }}>
            <input type="checkbox" name="autoHideOnBackground" defaultChecked={settings.autoHideOnBackground} style={{ marginTop: 3 }} />
            <span>
              <strong>Auto-hide when switching tabs or apps</strong> — opens the neutral Field Notes cover whenever this tab goes into the background.
            </span>
          </label>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 14 }}>
            <input type="checkbox" name="discreetNotifications" defaultChecked={settings.discreetNotifications} style={{ marginTop: 3 }} />
            <span>
              <strong>Discreet notification wording</strong> — uses neutral wording (“Field Notes: Daily reflection ready”) instead of pagan or lunar terms on lock screens.
            </span>
          </label>
        </div>

        <div>
          <button type="submit" style={btn}>Save privacy preferences</button>
        </div>
      </form>

      <PrivacyLockSettings
        initialEnabled={lockSettings.lockEnabled}
        initialKind={lockSettings.lockKind}
        initialScope={lockSettings.lockScope}
        initialAfterMinutes={lockSettings.lockAfterMinutes}
      />

      <Card style={{ marginTop: 16 }}>
        <strong>Honest limits</strong>
        <p style={{ ...muted, margin: '6px 0 0' }}>
          Broom-Closet mode is a privacy screen for shoulder-surfing and home-screen discretion, not device encryption. Your account data is protected by sign-in and database Row-Level Security, and you can read our full{' '}
          <a href="/community/privacy" style={link}>Privacy Promise</a> anytime.
        </p>
      </Card>
    </main>
  )
}
