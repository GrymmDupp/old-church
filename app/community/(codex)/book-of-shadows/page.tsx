import { resource as traditionResource } from '@/lib/community/resources'
import { Fragment } from 'react'
import { page, H1, H2, Card, muted, btn, input, card, link } from '@/components/community/ui'
import {
  getMemberPreferences,
  listBosSections,
  listBosEntries,
  listMemberUploads,
  getPrivacyLockSettings,
} from '@/lib/data/bos'
import { listBookmarks, JOURNAL_ENTRY_TYPES } from '@/lib/data/pagan-features'
import { getViewer } from '@/lib/data/community'
import { PATH_JOURNAL } from '@/lib/community/library'
import { peaceFor, entry, guildName, GUILDS } from '@/lib/community/codex'
import BosSupplyBody, { ShopSupplyLink, unplacedShopItems } from '@/components/shop/BosSupplyBody'
import { supplyListFromText, type SupplyList } from '@/lib/shop/related-products'
import { getSkySnapshot, type MoonPhaseName } from '@/lib/community/sky'
import {
  WHEEL_DAYS,
  SECTION_COLOR_TOKENS,
  EXPERIENCE_MODES,
  wheelDayForDate,
} from '@/lib/community/bos'
import { toggleBookmarkAction } from '../pagan-actions'
import {
  saveBosEntryAction,
  togglePinBosEntryAction,
  deleteBosEntryAction,
  createBosSectionAction,
  renameBosSectionAction,
  reorderBosSectionAction,
  archiveBosSectionAction,
  deleteBosSectionAction,
} from '../bos-actions'
import BosThemeWrapper from '@/components/community/BosThemeWrapper'
import BosLockGate from '@/components/community/BosLockGate'
import BosOfflineSync from '@/components/community/BosOfflineSync'
import BosUploadWidget from '@/components/community/BosUploadWidget'
import BosSharePanel from '@/components/community/BosSharePanel'
import { listMyUploadShares } from '@/lib/data/bos-sharing'
import BosEntryBody from '@/components/community/BosEntryBody'
import BosIcon from '@/components/community/BosIcon'

export const dynamic = 'force-dynamic'

const MOON_OPTIONS: MoonPhaseName[] = [
  'New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous',
  'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent',
]

function bookmarkHref(kind: 'codex' | 'guild' | 'zine', targetId: string): { label: string; href: string } {
  if (kind === 'codex') {
    const e = entry(targetId)
    if (e) return { label: e.title, href: '/community/codex/' + e.collection + '/' + e.id }
    const tradition = traditionResource(targetId)
    if (tradition?.category === 'traditions-paths') return { label: tradition.title, href: '/community/resources/traditions-paths/' + tradition.id }
    return { label: targetId, href: '/community/search?q=' + encodeURIComponent(targetId) }
  }
  if (kind === 'guild') {
    const g = entry(targetId)
    return { label: g ? guildName(g) : targetId, href: '/community/guilds/' + targetId }
  }
  return { label: targetId, href: '/community/library/' + encodeURIComponent(targetId) }
}

export default async function BookOfShadowsPage({
  searchParams,
}: {
  searchParams: {
    saved?: string
    error?: string
    prompt?: string
    section?: string
    tab?: string
    q?: string
    type?: string
    moon?: string
    tag?: string
    pinned?: string
  }
}) {
  const [viewer, prefs, allSections, bookmarks, uploadsData, lockSettings, myShares] = await Promise.all([
    getViewer(),
    getMemberPreferences(),
    listBosSections(true),
    listBookmarks(),
    listMemberUploads(),
    getPrivacyLockSettings(),
    listMyUploadShares(),
  ])

  const activeSections = allSections.filter(s => !s.archivedAt)
  const archivedSections = allSections.filter(s => !!s.archivedAt)
  const activeTab = searchParams.tab === 'saved' ? 'saved' : (searchParams.section || 'all')

  const entries = await listBosEntries({
    q: searchParams.q,
    sectionId: activeTab === 'saved' ? 'all' : activeTab,
    type: searchParams.type,
    moonPhase: searchParams.moon,
    tag: searchParams.tag,
    pinnedOnly: searchParams.pinned === '1',
  })

  const sky = getSkySnapshot()
  const peace = peaceFor()
  const guildsList = GUILDS
  const todayWheelDay = wheelDayForDate()
  const prompt = (searchParams.prompt ?? '').slice(0, 300)
  const prompts = [
    ...(peace ? ['Today’s Pause for Peace: ' + peace.title + '. What does it ask of me?'] : []),
    ...PATH_JOURNAL.columns.slice(1).map(c => c + ':'),
  ]
  const userId = viewer.kind === 'member' ? viewer.userId : 'demo-member'
  const sectionMap = new Map(allSections.map(s => [s.id, s]))
  const supplyLists = new Map<string, SupplyList>()
  for (const e of entries) {
    const sec = e.sectionId ? sectionMap.get(e.sectionId) : null
    const label = [e.title ?? '', ...(e.tags ?? []), sec?.name ?? ''].join(' ')
    const isSpellOrRecipe =
      sec?.starterKey === 'spells_rituals' ||
      sec?.starterKey === 'herbal_kitchen' ||
      sec?.starterKey === 'altar_craft' ||
      e.entryType === 'ritual' ||
      /\b(spell|recipe)s?\b/i.test(label)
    if (!isSpellOrRecipe) continue
    const list = await supplyListFromText([e.title ?? '', e.body].join('\n'), e.linkedEntryIds ?? [])
    if (list) supplyLists.set(e.id, list)
  }

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community" style={link}>Community Home</a> / {prefs.bosTitle}
      </p>

      <BosLockGate serverLock={lockSettings} area="book_of_shadows" showLockButton>
        <BosThemeWrapper
          theme={prefs.bosTheme}
          font={prefs.bosFont}
          textSize={prefs.bosTextSize}
          reduceMotion={prefs.reduceMotion}
        >
          {/* Header & Customization Links */}
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
            <div>
              <H1>{prefs.bosTitle}</H1>
              {prefs.bosSubtitle && <p style={{ ...muted, margin: '0 0 6px', fontStyle: 'italic' }}>{prefs.bosSubtitle}</p>}
              <p style={{ ...muted, margin: 0, fontSize: 14 }}>
                Your Book of Shadows and private uploads are just for you. Neither other members nor the church’s administrators can read them.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <a
                href="/community/settings/practice"
                style={{
                  padding: '7px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--line)',
                  background: 'var(--surface)',
                  color: 'var(--fg)',
                  textDecoration: 'none',
                  fontSize: 13,
                }}
              >
                Customize theme &amp; mode ({EXPERIENCE_MODES[prefs.experienceMode].title.split(' ')[0]})
              </a>
              <a
                href="/api/community/bos/export?format=zip"
                style={{
                  padding: '7px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--line)',
                  background: 'var(--surface)',
                  color: 'var(--fg)',
                  textDecoration: 'none',
                  fontSize: 13,
                }}
              >
                Export .zip
              </a>
              <a
                href="/api/community/bos/export?format=print"
                target="_blank"
                rel="noreferrer"
                style={{
                  padding: '7px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--line)',
                  background: 'var(--surface)',
                  color: 'var(--fg)',
                  textDecoration: 'none',
                  fontSize: 13,
                }}
              >
                Printable / PDF
              </a>
              <a
                href="/community/settings/privacy"
                style={{
                  padding: '7px 12px',
                  borderRadius: 6,
                  border: '1px solid var(--line)',
                  background: 'var(--surface)',
                  color: 'var(--fg)',
                  textDecoration: 'none',
                  fontSize: 13,
                }}
              >
                App PIN lock
              </a>
            </div>
          </div>

          {prefs.experienceMode === 'new_witch' && (
            <Card style={{ borderColor: 'var(--accent)', background: 'var(--raised)' }}>
              <strong>New Witch tip:</strong>{' '}
              <span style={{ fontSize: 14 }}>
                Your Book of Shadows is your private notebook for reflections, herbal notes, tarot readings, and rituals. You can choose a section for each entry or leave it in <em>Unsorted</em> and organize it later. Everyone can enjoy all of The Purple Door Compendium, no matter how much experience they have.
              </span>
            </Card>
          )}

          {searchParams.saved && (
            <Card style={{ borderColor: 'var(--accent)', background: 'var(--raised)' }}>
              Entry saved privately to your {prefs.bosTitle}.
            </Card>
          )}
          {searchParams.error && (
            <Card style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
              {searchParams.error}
            </Card>
          )}

          <BosOfflineSync userId={userId} formId="bos-composer-form" />

          {/* Section Tabs */}
          <nav className="bos-section-tabs" aria-label="Book of Shadows sections" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
            <a
              href="/community/book-of-shadows"
              style={{
                padding: '6px 12px',
                borderRadius: 999,
                border: '1px solid ' + (activeTab === 'all' ? 'var(--accent)' : 'var(--line)'),
                background: activeTab === 'all' ? 'var(--raised)' : 'var(--surface)',
                color: 'var(--fg)',
                textDecoration: 'none',
                fontSize: 13,
                fontWeight: activeTab === 'all' ? 600 : 400,
              }}
            >
              All entries
            </a>
            {activeSections.map(sec => {
              const active = activeTab === sec.id
              const dot = SECTION_COLOR_TOKENS.find(c => c.key === sec.colorToken)?.dot ?? '#d6c3a5'
              return (
                <a
                  key={sec.id}
                  href={'/community/book-of-shadows?section=' + encodeURIComponent(sec.id)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 999,
                    border: '1px solid ' + (active ? 'var(--accent)' : 'var(--line)'),
                    background: active ? 'var(--raised)' : 'var(--surface)',
                    color: 'var(--fg)',
                    textDecoration: 'none',
                    fontSize: 13,
                    fontWeight: active ? 600 : 400,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: dot, display: 'inline-block' }} />
                  {sec.name}
                </a>
              )
            })}
            <a
              href="/community/book-of-shadows?section=unsorted"
              style={{
                padding: '6px 12px',
                borderRadius: 999,
                border: '1px solid ' + (activeTab === 'unsorted' ? 'var(--accent)' : 'var(--line)'),
                background: activeTab === 'unsorted' ? 'var(--raised)' : 'var(--surface)',
                color: 'var(--fg)',
                textDecoration: 'none',
                fontSize: 13,
              }}
            >
              Unsorted
            </a>
            <a
              href="/community/book-of-shadows?tab=saved"
              style={{
                padding: '6px 12px',
                borderRadius: 999,
                border: '1px solid ' + (activeTab === 'saved' ? 'var(--accent)' : 'var(--line)'),
                background: activeTab === 'saved' ? 'var(--raised)' : 'var(--surface)',
                color: 'var(--fg)',
                textDecoration: 'none',
                fontSize: 13,
              }}
            >
              Saved ({bookmarks.length})
            </a>
          </nav>

          {/* Manage Custom Sections (collapsible) */}
          <details style={{ ...card, marginBottom: 18 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 14 }}>
              Manage sections ({activeSections.length} active{archivedSections.length ? ', ' + archivedSections.length + ' archived' : ''})
            </summary>
            <div style={{ marginTop: 12, display: 'grid', gap: 10 }}>
              <form action={createBosSectionAction} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <input name="name" placeholder="New section name (e.g. Kitchen Witchcraft)" required maxLength={60} style={{ ...input, flex: '1 1 220px' }} />
                <select name="colorToken" style={{ ...input, width: 'auto' }}>
                  {SECTION_COLOR_TOKENS.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
                <button type="submit" style={btn}>Add section</button>
              </form>

              <div style={{ display: 'grid', gap: 6 }}>
                {activeSections.map((sec, idx) => (
                  <div key={sec.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, padding: '6px 8px', borderRadius: 6, background: 'var(--raised)' }}>
                    <form action={renameBosSectionAction} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, flex: 1 }}>
                      <input type="hidden" name="id" value={sec.id} />
                      <input name="name" defaultValue={sec.name} maxLength={60} style={{ ...input, flex: '1 1 160px', padding: '4px 8px' }} />
                      <select name="colorToken" defaultValue={sec.colorToken} style={{ ...input, width: 'auto', padding: '4px 8px' }}>
                        {SECTION_COLOR_TOKENS.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                      </select>
                      <button type="submit" style={{ ...btn, padding: '4px 10px', fontSize: 12 }}>Save</button>
                    </form>
                    <form action={reorderBosSectionAction}>
                      <input type="hidden" name="id" value={sec.id} />
                      <input type="hidden" name="direction" value="up" />
                      <button type="submit" disabled={idx === 0} style={{ padding: '4px 8px', fontSize: 12, cursor: 'pointer' }} aria-label={'Move ' + sec.name + ' up'}>↑</button>
                    </form>
                    <form action={reorderBosSectionAction}>
                      <input type="hidden" name="id" value={sec.id} />
                      <input type="hidden" name="direction" value="down" />
                      <button type="submit" disabled={idx === activeSections.length - 1} style={{ padding: '4px 8px', fontSize: 12, cursor: 'pointer' }} aria-label={'Move ' + sec.name + ' down'}>↓</button>
                    </form>
                    <form action={archiveBosSectionAction}>
                      <input type="hidden" name="id" value={sec.id} />
                      <input type="hidden" name="archive" value="true" />
                      <button type="submit" style={{ padding: '4px 8px', fontSize: 12, cursor: 'pointer' }}>Archive</button>
                    </form>
                    {!sec.starterKey && (
                      <form action={deleteBosSectionAction}>
                        <input type="hidden" name="id" value={sec.id} />
                        <button type="submit" className="pd-delete" style={{ padding: '4px 8px', fontSize: 12, cursor: 'pointer' }}>Delete</button>
                      </form>
                    )}
                  </div>
                ))}
              </div>

              {archivedSections.length > 0 && (
                <div style={{ marginTop: 6 }}>
                  <strong style={{ fontSize: 13 }}>Archived sections (your entries are still saved):</strong>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    {archivedSections.map(sec => (
                      <form key={sec.id} action={archiveBosSectionAction} style={{ display: 'inline' }}>
                        <input type="hidden" name="id" value={sec.id} />
                        <input type="hidden" name="archive" value="false" />
                        <button type="submit" style={{ padding: '4px 10px', fontSize: 12, cursor: 'pointer' }}>
                          Restore “{sec.name}”
                        </button>
                      </form>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </details>

          <BosSharePanel uploads={uploadsData.uploads} initialShares={myShares} />

          {activeTab === 'saved' ? (
            <section>
              <H2>Saved Bookmarks</H2>
              {bookmarks.length === 0 ? (
                <Card><p style={muted}>You haven’t saved any bookmarks yet. Choose “Save to Book of Shadows” on a Compendium entry, guild, or eZine to keep it here.</p></Card>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {bookmarks.map(b => {
                    const info = bookmarkHref(b.targetKind, b.targetId)
                    return (
                      <Card key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 0 }}>
                        <div>
                          <span style={{ fontSize: 11, textTransform: 'uppercase', color: 'var(--muted)' }}>{b.targetKind}</span>{' '}
                          <a href={info.href} style={{ ...link, fontWeight: 600 }}>{info.label}</a>
                          {b.note && <div style={{ ...muted, fontSize: 13 }}>{b.note}</div>}
                        </div>
                        <form action={toggleBookmarkAction}>
                          <input type="hidden" name="targetKind" value={b.targetKind} />
                          <input type="hidden" name="targetId" value={b.targetId} />
                          <input type="hidden" name="returnTo" value="/community/book-of-shadows?tab=saved" />
                          <button type="submit" style={{ padding: '4px 10px', fontSize: 12, cursor: 'pointer' }}>Remove</button>
                        </form>
                      </Card>
                    )
                  })}
                </div>
              )}
            </section>
          ) : (
            <>
              {/* New Entry Composer */}
              <H2>New entry</H2>
              <form id="bos-composer-form" action={saveBosEntryAction} style={{ ...card, display: 'grid', gap: 12 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 10 }}>
                  <input name="title" placeholder="Title (optional)" maxLength={200} style={input} />
                  <select name="sectionId" defaultValue={activeTab !== 'all' && activeTab !== 'unsorted' ? activeTab : ''} style={input}>
                    <option value="">Unsorted</option>
                    {activeSections.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  <select name="entryType" defaultValue="note" style={input}>
                    {JOURNAL_ENTRY_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))', gap: 10 }}>
                  <input name="entryDate" type="date" defaultValue={sky.localDate} style={input} />
                  <select name="moonPhase" defaultValue={prefs.autoStampMoon ? sky.moon.phase : ''} style={input}>
                    <option value="">No moon tag</option>
                    {MOON_OPTIONS.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                  <input type="hidden" name="moonIllumination" value={String(sky.moon.illuminationPct)} />
                  <select name="wheelDay" defaultValue={prefs.autoStampWheel ? todayWheelDay : ''} style={input}>
                    <option value="">No Wheel day tag</option>
                    {WHEEL_DAYS.map(w => <option key={w} value={w}>{w}</option>)}
                  </select>
                  <select name="bodyFormat" defaultValue="markdown" style={input}>
                    <option value="markdown">Markdown formatting</option>
                    <option value="plain">Plain text</option>
                  </select>
                </div>

                {prefs.experienceMode === 'new_witch' && prompts.length > 0 && (
                  <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                    <strong>Gentle prompts:</strong> {prompts.slice(0, 3).join(' · ')}
                  </div>
                )}

                <textarea
                  name="body"
                  required
                  rows={6}
                  maxLength={100000}
                  defaultValue={prompt}
                  placeholder="Write your reflection, ritual notes, or observations here. To add a heading, start a line with ##; surround words with **double stars** for bold text."
                  style={{ ...input, minHeight: 150, resize: 'vertical', fontFamily: 'inherit' }}
                />

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 10 }}>
                  <input name="tags" placeholder="Tags (comma-separated, e.g. yule, mugwort)" style={input} />
                  <input name="linkedEntryIds" placeholder="Link a Compendium entry (optional). Use its type and name, such as plant--mugwort." style={input} />
                  <select name="guildId" defaultValue="" style={input}>
                    <option value="">Link to a Guild (optional)</option>
                    {guildsList.map(g => (
                      <option key={g.id} value={g.id.replace(/^guilds-/, 'guild--')}>
                        {guildName(g)}
                      </option>
                    ))}
                  </select>
                </div>

                <BosUploadWidget
                  initialUsedBytes={uploadsData.usedBytes}
                  quotaBytes={uploadsData.quotaBytes}
                  hiddenInputName="uploadIds"
                />

                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <label style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <input type="checkbox" name="pinned" /> Pin to top
                  </label>
                  <button type="submit" style={btn}>Save to {prefs.bosTitle}</button>
                </div>
              </form>

              {/* Filter Bar */}
              <form method="get" action="/community/book-of-shadows" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '18px 0 12px', alignItems: 'center' }}>
                {activeTab !== 'all' && <input type="hidden" name="section" value={activeTab} />}
                <input name="q" defaultValue={searchParams.q ?? ''} placeholder="Search entries…" style={{ ...input, flex: '1 1 180px' }} />
                <select name="type" defaultValue={searchParams.type ?? 'all'} style={{ ...input, width: 'auto' }}>
                  <option value="all">All types</option>
                  {JOURNAL_ENTRY_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
                <select name="moon" defaultValue={searchParams.moon ?? 'all'} style={{ ...input, width: 'auto' }}>
                  <option value="all">All moons</option>
                  {MOON_OPTIONS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
                <label style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <input type="checkbox" name="pinned" value="1" defaultChecked={searchParams.pinned === '1'} /> Pinned only
                </label>
                <button type="submit" style={{ ...btn, padding: '7px 14px' }}>Filter</button>
              </form>

              {/* Entries List */}
              <H2>Your entries ({entries.length})</H2>
              {entries.length === 0 ? (
                <Card><p style={muted}>We didn’t find any entries here. Try choosing another section or changing your filters.</p></Card>
              ) : (
                <div style={{ display: 'grid', gap: 14 }}>
                  {entries.map(e => {
                    const sec = e.sectionId ? sectionMap.get(e.sectionId) : null
                    return (
                      <article key={e.id} style={{ ...card, marginBottom: 0 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <div>
                            <h3 style={{ margin: '0 0 4px' }}>
                              {e.pinned ? <BosIcon name="pin" label="Pinned" /> : null}
                              {e.title || 'Untitled entry'}
                              {unplacedShopItems(e.body, supplyLists.get(e.id) ?? null)
                                .filter(item => (e.title ?? '').toLowerCase().includes(item.label.toLowerCase()))
                                .map((item, i) => <ShopSupplyLink key={'shop-' + i} item={item} />)}
                            </h3>
                            <div style={{ ...muted, fontSize: 13 }}>
                              {e.entryDate || e.createdAt.slice(0, 10)}
                              {' · '}
                              <span>{e.entryType}</span>
                              {sec && <> · <strong>{sec.name}</strong></>}
                              {e.moonPhase && <> · <BosIcon name="moon" phase={e.moonPhase} />{e.moonPhase}</>}
                              {e.wheelDay && <> · {e.wheelDay}</>}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <form action={togglePinBosEntryAction}>
                              <input type="hidden" name="id" value={e.id} />
                              <input type="hidden" name="pinned" value={e.pinned ? 'false' : 'true'} />
                              <button type="submit" style={{ padding: '4px 9px', fontSize: 12, cursor: 'pointer' }}>
                                {e.pinned ? 'Unpin' : 'Pin'}
                              </button>
                            </form>
                            <form action={deleteBosEntryAction}>
                              <input type="hidden" name="id" value={e.id} />
                              <button type="submit" className="pd-delete" style={{ padding: '4px 9px', fontSize: 12, cursor: 'pointer' }}>
                                Delete
                              </button>
                            </form>
                          </div>
                        </div>

                        <div style={{ marginTop: 10 }}>
                          {supplyLists.has(e.id) ? (
                            <BosSupplyBody body={e.body} markdown={e.bodyFormat === 'markdown'} list={supplyLists.get(e.id) ?? null} />
                          ) : (
                            <BosEntryBody body={e.body} markdown={e.bodyFormat === 'markdown'} />
                          )}
                        </div>

                        {e.attachments.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
                            {e.attachments.map(att => (
                              <div key={att.uploadId} style={{ padding: 8, borderRadius: 6, border: '1px solid var(--line)', background: 'var(--raised)', maxWidth: 220 }}>
                                {att.upload.kind === 'image' ? (
                                  <a href={'/api/community/uploads/' + att.uploadId + '/file'} target="_blank" rel="noreferrer">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={'/api/community/uploads/' + att.uploadId + '/file'}
                                      alt={att.upload.altText || att.upload.title || 'Book of Shadows attachment'}
                                      style={{ maxWidth: '100%', maxHeight: 150, borderRadius: 4, display: 'block' }}
                                    />
                                  </a>
                                ) : att.upload.kind === 'audio' ? (
                                  <div style={{ minWidth: 210 }}>
                                    <div style={{ fontSize: 12, marginBottom: 4, fontWeight: 500 }}>
                                      <BosIcon name="audio" />{att.upload.title || att.upload.originalName || 'Audio Recording'}
                                    </div>
                                    <audio
                                      controls
                                      preload="none"
                                      src={'/api/community/uploads/' + att.uploadId + '/file'}
                                      style={{ width: '100%', height: 34 }}
                                    />
                                  </div>
                                ) : (
                                  <a
                                    href={'/api/community/uploads/' + att.uploadId + '/file'}
                                    style={{ ...link, fontSize: 13 }}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    <BosIcon name="document" />{att.upload.title || att.upload.originalName || 'Download PDF'}
                                  </a>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {e.linkedEntryIds.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                            {e.linkedEntryIds.map(cid => {
                              const ce = entry(cid)
                              return (
                                <Fragment key={cid}>
                                <a
                                  key={cid}
                                  href={ce ? '/community/codex/' + ce.collection + '/' + ce.id : '/community/search?q=' + encodeURIComponent(cid)}
                                  style={{
                                    padding: '3px 9px',
                                    borderRadius: 999,
                                    border: '1px solid var(--line)',
                                    background: 'var(--raised)',
                                    color: 'var(--accent)',
                                    fontSize: 12,
                                    textDecoration: 'none',
                                  }}
                                >
                                  {ce ? ce.title : cid}
                                </a>
                                {ce && e.linkedEntryIds.indexOf(cid) === e.linkedEntryIds.findIndex(other => {
                                  const linked = entry(other)
                                  return linked?.title.toLowerCase() === ce.title.toLowerCase()
                                }) ? unplacedShopItems(e.body, supplyLists.get(e.id) ?? null)
                                  .filter(item => item.label.toLowerCase() === ce.title.toLowerCase() && !(e.title ?? '').toLowerCase().includes(item.label.toLowerCase()))
                                  .map((item, i) => <ShopSupplyLink key={'shop-' + cid + i} item={item} />) : null}
                                </Fragment>
                              )
                            })}
                          </div>
                        )}

                        {(() => {
                          const dayTag = (e.tags ?? []).find(t => t.startsWith('planner-day:'))
                          const day = dayTag ? dayTag.slice('planner-day:'.length) : ''
                          if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null
                          return (
                            <p style={{ marginTop: 8 }}>
                              <a href={'/community/planner?date=' + day} style={{ color: 'var(--accent)', fontSize: 14 }}>
                                Open this day in the Daily Planner
                              </a>
                            </p>
                          )
                        })()}

                        {e.tags.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                            {e.tags.map(t => (
                              <a
                                key={t}
                                href={'/community/book-of-shadows?tag=' + encodeURIComponent(t)}
                                style={{ fontSize: 12, color: 'var(--muted)', textDecoration: 'none' }}
                              >
                                #{t}
                              </a>
                            ))}
                          </div>
                        )}
                      </article>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </BosThemeWrapper>
      </BosLockGate>
    </main>
  )
}
