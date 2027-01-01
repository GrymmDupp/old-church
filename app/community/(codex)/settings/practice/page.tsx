import { page, H1, H2, Card, muted, btn, input, card, link } from '@/components/community/ui'
import { getMemberPreferences, getMemberLocale } from '@/lib/data/bos'
import { GUILDS, guildName } from '@/lib/community/codex'
import {
  EXPERIENCE_MODES,
  BOS_THEMES,
  BOS_FONTS,
  BOS_TEXT_SIZES,
  BOS_TITLE_PRESETS,
  PATH_TAG_PRESETS,
  BIOREGIONS,
  HOME_BLOCKS,
  homeBlockVisible,
  USDA_ZONES,
  COMMON_TIMEZONES,
  type ExperienceMode,
  type BosThemeKey,
  type BosFontKey,
  type BosTextSize,
} from '@/lib/community/bos'
import {
  savePracticeSettingsAction,
  saveLocaleAction,
  clearLocaleAction,
} from '../../bos-actions'

export const dynamic = 'force-dynamic'

const MODES: ExperienceMode[] = ['new_witch', 'practitioner', 'elder']
const THEMES = Object.keys(BOS_THEMES) as BosThemeKey[]
const FONTS = Object.keys(BOS_FONTS) as BosFontKey[]
const SIZES = Object.keys(BOS_TEXT_SIZES) as BosTextSize[]

export default async function PracticeSettingsPage({
  searchParams,
}: {
  searchParams: { saved?: string; error?: string }
}) {
  const [prefs, locale] = await Promise.all([
    getMemberPreferences(),
    getMemberLocale(),
  ])
  const guilds = GUILDS
  const customTags = prefs.pathTags.filter(t => !PATH_TAG_PRESETS.includes(t))

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community" style={link}>Community Home</a> / Practice, Mode &amp; Book of Shadows
      </p>
      <H1>Practice Mode, Book of Shadows &amp; Location</H1>
      <p style={muted}>
        No two pagans are alike, so you can tailor this space to suit your experience, your traditions, and your Book of Shadows.
        Everything is <strong>private to your account</strong> and <strong>never locks any Compendium content</strong>.
      </p>

      {searchParams.saved && (
        <Card style={{ borderColor: 'var(--accent)', background: 'var(--raised)' }}>
          {searchParams.saved === 'locale'
            ? 'We’ve saved your location privately to personalize your foraging seasons and sky details.'
            : searchParams.saved === 'locale_cleared'
              ? 'Private location cleared.'
              : 'Practice & Book of Shadows preferences saved.'}
        </Card>
      )}
      {searchParams.error && (
        <Card style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
          {searchParams.error}
        </Card>
      )}

      {/* Experience Mode + BoS Appearance + Path & Guilds */}
      <form action={savePracticeSettingsAction} style={{ ...card, display: 'grid', gap: 20 }}>
        <div>
          <H2>1. Experience mode</H2>
          <p style={{ ...muted, fontSize: 14, marginTop: 4 }}>
            This setting changes how much guidance and detail you see. It doesn’t affect your guild rank or hide anything in The Purple Door Compendium.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {MODES.map(m => {
              const info = EXPERIENCE_MODES[m]
              return (
                <label
                  key={m}
                  style={{
                    display: 'grid',
                    gap: 4,
                    padding: 12,
                    borderRadius: 8,
                    border: '1px solid ' + (prefs.experienceMode === m ? 'var(--accent)' : 'var(--line)'),
                    background: prefs.experienceMode === m ? 'var(--raised)' : 'var(--surface)',
                    cursor: 'pointer',
                  }}
                >
                  <span>
                    <input type="radio" name="experienceMode" value={m} defaultChecked={prefs.experienceMode === m} />{' '}
                    <strong>{info.title}</strong>
                  </span>
                  <span style={{ fontSize: 13, color: 'var(--muted)' }}>{info.subtitle}</span>
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>{info.summary}</span>
                </label>
              )
            })}
          </div>
        </div>

        <div>
          <H2>2. Book of Shadows title &amp; theme</H2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginBottom: 12 }}>
            <label style={{ fontSize: 14 }}>
              Book title (presets: {BOS_TITLE_PRESETS.join(', ')})
              <input name="bosTitle" defaultValue={prefs.bosTitle} maxLength={60} style={{ ...input, marginTop: 4 }} />
            </label>
            <label style={{ fontSize: 14 }}>
              Subtitle (optional)
              <input name="bosSubtitle" defaultValue={prefs.bosSubtitle ?? ''} maxLength={120} placeholder="e.g. Great Lakes Herbal & Lunar Notes" style={{ ...input, marginTop: 4 }} />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, marginBottom: 12 }}>
            {THEMES.map(tk => {
              const t = BOS_THEMES[tk]
              return (
                <label
                  key={tk}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    padding: 10,
                    borderRadius: 8,
                    border: '1px solid ' + (prefs.bosTheme === tk ? 'var(--accent)' : 'var(--line)'),
                    background: prefs.bosTheme === tk ? 'var(--raised)' : 'var(--surface)',
                    cursor: 'pointer',
                  }}
                >
                  <input type="radio" name="bosTheme" value={tk} defaultChecked={prefs.bosTheme === tk} style={{ marginTop: 4 }} />
                  <span
                    aria-hidden="true"
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 6,
                      background: t.swatchBg,
                      border: '2px solid ' + t.swatchAccent,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: t.swatchText,
                      fontSize: 12,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    Aa
                  </span>
                  <span>
                    <strong style={{ display: 'block', fontSize: 14 }}>{t.name}</strong>
                    <span style={{ fontSize: 12, color: 'var(--muted)' }}>{t.feel}</span>
                  </span>
                </label>
              )
            })}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            <label style={{ fontSize: 14 }}>
              Font style
              <select name="bosFont" defaultValue={prefs.bosFont} style={{ ...input, marginTop: 4 }}>
                {FONTS.map(fk => <option key={fk} value={fk}>{BOS_FONTS[fk].label}</option>)}
              </select>
            </label>
            <label style={{ fontSize: 14 }}>
              Text size
              <select name="bosTextSize" defaultValue={prefs.bosTextSize} style={{ ...input, marginTop: 4 }}>
                {SIZES.map(sk => <option key={sk} value={sk}>{BOS_TEXT_SIZES[sk].label}</option>)}
              </select>
            </label>
          </div>

          <div style={{ display: 'grid', gap: 6, marginTop: 10, fontSize: 14 }}>
            <label><input type="checkbox" name="autoStampMoon" defaultChecked={prefs.autoStampMoon} /> Add tonight’s moon phase to new entries automatically</label>
            <label><input type="checkbox" name="autoStampWheel" defaultChecked={prefs.autoStampWheel} /> Add the day’s Wheel of the Week theme to new entries automatically</label>
            <label><input type="checkbox" name="reduceMotion" defaultChecked={prefs.reduceMotion} /> Reduce motion and animations</label>
            <label><input type="checkbox" name="applyThemeGlobally" defaultChecked={prefs.applyThemeGlobally} /> Remember theme preference across community pages</label>
          </div>
        </div>

        <div>
          <H2>3. Path tags &amp; pinned guilds (optional)</H2>
          <p style={{ ...muted, fontSize: 14, marginTop: 4 }}>
            Pick any path or tradition tags that resonate with you, and pin up to 4 favorite guilds to your Community Home bar.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            {PATH_TAG_PRESETS.map(tag => (
              <label key={tag} style={{ padding: '4px 10px', borderRadius: 999, border: '1px solid var(--line)', fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" name="pathTags" value={tag} defaultChecked={prefs.pathTags.includes(tag)} /> {tag}
              </label>
            ))}
          </div>
          <label style={{ fontSize: 14, display: 'block', marginBottom: 12 }}>
            Your own traditions or paths (separate them with commas)
            <input name="customPathTags" defaultValue={customTags.join(', ')} placeholder="e.g. Kitchen Herbalist, Michigan Folklore" style={{ ...input, marginTop: 4 }} />
          </label>

          <strong style={{ display: 'block', fontSize: 14, marginBottom: 6 }}>Pin up to 4 favorite guilds:</strong>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 6 }}>
            {guilds.map(g => (
              <label key={g.id} style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                <input type="checkbox" name="pinnedGuilds" value={g.id} defaultChecked={prefs.pinnedGuilds.includes(g.id)} />
                {guildName(g)}
              </label>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 12, fontSize: 13 }}>
            <label><input type="checkbox" name="seasonalSabbats" defaultChecked={prefs.seasonalSabbats} /> Wheel of the Year Sabbats</label>
            <label><input type="checkbox" name="seasonalLunar" defaultChecked={prefs.seasonalLunar} /> Lunar phases</label>
            <label><input type="checkbox" name="seasonalLocal" defaultChecked={prefs.seasonalLocal} /> Local USDA zone / bioregion cues</label>
            <label><input type="checkbox" name="seasonalPersonal" defaultChecked={prefs.seasonalPersonal} /> Personal observance dates</label>
          </div>
        </div>

        <div>
          <Card style={{ marginBottom: 0 }}>
          <H2>Modular Community Home</H2>
          <p style={{ ...muted, fontSize: 14, marginTop: 0 }}>
            Choose which modules appear on your Community Home screen. You can also manage{' '}
            <a href="/community/settings/reminders" style={link}>Opt-In Moon &amp; Sabbat Reminders</a>{' '}
            or browse{' '}
            <a href="/community/audio" style={link}>Human-Recorded Audio Practices</a>.
          </p>
          <label style={{ fontSize: 14, display: 'block', marginBottom: 10 }}>
            <input type="checkbox" name="homeLayoutCustom" defaultChecked={prefs.homeLayoutCustom} /> Use my custom home layout below
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
            {HOME_BLOCKS.map(m => {
              return (
                <label key={m.key} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: 14, border: '1px solid var(--line)', borderRadius: 'var(--radius)', fontSize: 16, fontFamily: '"Newsreader", Georgia, serif' }}>
                  <input type="checkbox" name="homeLayout" value={m.key} defaultChecked={homeBlockVisible({ homeLayout: prefs.homeLayout, homeLayoutCustom: true }, m.key)} style={{ marginTop: 5, width: 22, height: 22, flexShrink: 0 }} />
                  <span>
                    <strong style={{ display: 'block' }}>{m.label}</strong>
                    <span style={{ color: 'var(--muted)' }}>{m.description}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </Card>

        <button type="submit" style={btn}>Save practice &amp; Book of Shadows settings</button>
        </div>
      </form>

      {/* Optional Private Member Locale (M05) */}
      <form action={saveLocaleAction} style={{ ...card, display: 'grid', gap: 12, marginTop: 18 }}>
        <div>
          <H2>4. Optional private location &amp; USDA zone</H2>
          <p style={{ ...muted, fontSize: 14, marginTop: 4 }}>
            Completely optional. Used only to personalize your foraging season windows and Today’s Sky timing.
            Stored privately under your account — <strong>never visible to other members or admins</strong>.
          </p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          <label style={{ fontSize: 14 }}>
            5-digit ZIP (optional)
            <input name="postalCode" defaultValue={locale.postalCode ?? ''} maxLength={5} pattern="[0-9]{5}" placeholder="49246" style={{ ...input, marginTop: 4 }} />
          </label>
          <label style={{ fontSize: 14 }}>
            State (2-letter)
            <input name="stateCode" defaultValue={locale.stateCode ?? ''} maxLength={2} placeholder="MI" style={{ ...input, marginTop: 4, textTransform: 'uppercase' }} />
          </label>
          <label style={{ fontSize: 14 }}>
            USDA Plant Hardiness Zone
            <select name="usdaZone" defaultValue={locale.usdaZone ?? ''} style={{ ...input, marginTop: 4 }}>
              <option value="">Not set</option>
              {USDA_ZONES.map(z => <option key={z} value={z}>Zone {z}</option>)}
            </select>
          </label>
          <label style={{ fontSize: 14 }}>
            US Bioregion
            <select name="bioregion" defaultValue={locale.bioregion ?? ''} style={{ ...input, marginTop: 4 }}>
              <option value="">Not set</option>
              {BIOREGIONS.map(b => <option key={b.key} value={b.key}>{b.label}</option>)}
            </select>
          </label>
          <label style={{ fontSize: 14 }}>
            Local timezone
            <select name="timezone" defaultValue={locale.timezone ?? 'America/Detroit'} style={{ ...input, marginTop: 4 }}>
              {COMMON_TIMEZONES.map(tz => <option key={tz} value={tz}>{tz}</option>)}
            </select>
          </label>
        </div>
        <label style={{ fontSize: 14 }}>
          <input type="checkbox" name="useForMap" defaultChecked={locale.useForMap} /> Use my region as the default area when the Community Map launches
        </label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button type="submit" style={btn}>Save private location</button>
        </div>
      </form>

      {(locale.postalCode || locale.stateCode || locale.usdaZone || locale.bioregion) && (
        <form action={clearLocaleAction} style={{ marginTop: 8 }}>
          <button type="submit" style={{ padding: '6px 12px', fontSize: 13, color: 'var(--danger)', background: 'transparent', border: '1px solid var(--line)', borderRadius: 6, cursor: 'pointer' }}>
            Clear my saved location
          </button>
        </form>
      )}
    </main>
  )
}
