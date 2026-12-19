import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import {
  getMemberPreferences,
  listBosSections,
  listBosEntries,
  listMemberUploads,
  getMemberUploadBytes,
} from '@/lib/data/bos'
import { listBookmarks } from '@/lib/data/pagan-features'
import { BOS_THEMES, BOS_FONTS } from '@/lib/community/bos'
import { buildZip, type ZipEntry } from '@/lib/ezine/zip'

export const dynamic = 'force-dynamic'

function slugify(input: string, fallback: string): string {
  const s = (input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
  return s || fallback
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function yamlStr(val: string | null | undefined): string {
  if (!val) return '""'
  return JSON.stringify(val)
}

export async function GET(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) {
    return NextResponse.json({ ok: false, message: 'Sign in as a community member to export your Book of Shadows.' }, { status: 401 })
  }

  const format = req.nextUrl.searchParams.get('format') === 'print' ? 'print' : 'zip'
  const sectionFilter = req.nextUrl.searchParams.get('section')?.trim() || null

  const [prefs, sections, allEntries, bookmarks, uploadSummary] = await Promise.all([
    getMemberPreferences(),
    listBosSections(),
    listBosEntries(),
    listBookmarks(),
    listMemberUploads(),
  ])

  const entries = sectionFilter ? allEntries.filter(e => e.sectionId === sectionFilter) : allEntries
  const sectionMap = new Map(sections.map((s, idx) => [s.id, { ...s, num: String(idx + 1).padStart(2, '0') }]))
  const today = new Date().toISOString().slice(0, 10)
  const rootSlug = slugify(prefs.bosTitle, 'my-book-of-shadows') + '-' + today

  if (format === 'print') {
    const theme = BOS_THEMES[prefs.bosTheme] ?? BOS_THEMES.candlelit_parchment
    const font = BOS_FONTS[prefs.bosFont] ?? BOS_FONTS.serif

    const grouped = new Map<string, typeof entries>()
    for (const e of entries) {
      const key = e.sectionId ?? '__unfiled'
      const list = grouped.get(key) ?? []
      list.push(e)
      grouped.set(key, list)
    }

    const tocHtml = sections
      .filter(s => (grouped.get(s.id)?.length ?? 0) > 0)
      .map(s => `<li><a href="#sec-${escapeHtml(s.id)}">${escapeHtml(s.name)}</a> (${grouped.get(s.id)?.length ?? 0})</li>`)
      .join('')

    const renderEntry = (e: (typeof entries)[number]) => {
      const attHtml = e.attachments.length
        ? '<div class="atts"><strong>Attachments:</strong><ul>' +
          e.attachments
            .map(a => {
              const label = escapeHtml(a.upload.title || a.upload.originalName || 'Attachment')
              if (a.upload.kind === 'image') {
                return `<li>${label} (image — full file included in the .zip export)</li>`
              }
              return `<li>${label} (${escapeHtml(a.upload.kind)} — full file included in the .zip export)</li>`
            })
            .join('') +
          '</ul></div>'
        : ''
      const meta = [
        e.entryDate || e.createdAt.slice(0, 10),
        e.entryType,
        e.moonPhase ? `Moon: ${e.moonPhase}` : null,
        e.wheelDay ? `Wheel: ${e.wheelDay}` : null,
      ]
        .filter(Boolean)
        .join(' · ')
      const tagsHtml = e.tags.length
        ? '<div class="tags">' + e.tags.map(t => `<span>#${escapeHtml(t)}</span>`).join(' ') + '</div>'
        : ''
      return `<article class="entry">
        <h3>${escapeHtml(e.title || 'Untitled Entry')}</h3>
        <div class="meta">${escapeHtml(meta)}</div>
        <div class="body">${escapeHtml(e.body).replace(/\n/g, '<br/>')}</div>
        ${tagsHtml}
        ${attHtml}
      </article>`
    }

    const sectionsHtml = [
      ...sections
        .filter(s => (grouped.get(s.id)?.length ?? 0) > 0)
        .map(s => `<section id="sec-${escapeHtml(s.id)}" class="section">
          <h2>${escapeHtml(s.name)}</h2>
          ${(grouped.get(s.id) ?? []).map(renderEntry).join('')}
        </section>`),
      ...(grouped.get('__unfiled')?.length
        ? [`<section class="section"><h2>Unfiled Entries</h2>${grouped.get('__unfiled')!.map(renderEntry).join('')}</section>`]
        : []),
    ].join('')

    const bookmarksHtml = bookmarks.length
      ? `<section class="section"><h2>Saved Compendium &amp; Community Bookmarks</h2><ul>${bookmarks
          .map(b => `<li><strong>${escapeHtml(b.targetKind)}</strong>: ${escapeHtml(b.targetId)}${b.note ? ' — ' + escapeHtml(b.note) : ''}</li>`)
          .join('')}</ul></section>`
      : ''

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(prefs.bosTitle)} — Printable Export (${today})</title>
  <style>
    :root {
      --bg: ${theme.vars['--bg']};
      --fg: ${theme.vars['--fg']};
      --muted: ${theme.vars['--muted']};
      --accent: ${theme.vars['--accent']};
      --line: ${theme.vars['--line']};
    }
    body {
      font-family: ${font.family};
      background: var(--bg);
      color: var(--fg);
      max-width: 780px;
      margin: 0 auto;
      padding: 36px 28px 64px;
      line-height: 1.65;
    }
    .toolbar {
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      padding: 12px 16px; border: 1px solid var(--line); border-radius: 10px; margin-bottom: 28px;
    }
    .toolbar button, .toolbar a {
      padding: 8px 14px; border-radius: 6px; border: 1px solid var(--line);
      background: var(--accent); color: #fff; text-decoration: none; font-size: 14px; cursor: pointer;
    }
    .cover {
      border-bottom: 2px solid var(--line);
      padding-bottom: 24px;
      margin-bottom: 28px;
    }
    .cover h1 { margin: 0 0 6px; font-size: 32px; }
    .cover p { margin: 4px 0; color: var(--muted); }
    .toc { margin-bottom: 28px; padding: 16px 20px; border: 1px solid var(--line); border-radius: 10px; }
    .section { margin-top: 32px; }
    .section h2 { border-bottom: 1px solid var(--line); padding-bottom: 6px; color: var(--accent); }
    .entry { margin: 20px 0; padding: 14px 16px; border: 1px solid var(--line); border-radius: 8px; break-inside: avoid; }
    .entry h3 { margin: 0 0 4px; font-size: 19px; }
    .meta { font-size: 12px; color: var(--muted); margin-bottom: 10px; }
    .tags { margin-top: 8px; font-size: 12px; color: var(--muted); }
    .atts { margin-top: 10px; font-size: 13px; color: var(--muted); }
    @media print {
      .toolbar { display: none !important; }
      body { background: #fff !important; color: #111 !important; padding: 0; }
      .entry { border-color: #ccc; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span>Printable Book of Shadows · ${entries.length} entries</span>
    <div style="display:flex;gap:8px;">
      <a href="/api/community/bos/export?format=zip">Download .zip Archive</a>
      <button type="button" onclick="window.print()">Print / Save as PDF</button>
    </div>
  </div>
  <header class="cover">
    <h1>${escapeHtml(prefs.bosTitle)}</h1>
    ${prefs.bosSubtitle ? `<p>${escapeHtml(prefs.bosSubtitle)}</p>` : ''}
    <p>Exported from The Old Church with the Purple Door on ${today} · ${entries.length} entries · ${bookmarks.length} saved bookmarks</p>
  </header>
  ${tocHtml ? `<nav class="toc"><strong>Contents</strong><ul>${tocHtml}</ul></nav>` : ''}
  ${sectionsHtml || '<p>No entries in your Book of Shadows yet.</p>'}
  ${bookmarksHtml}
</body>
</html>`

    return new NextResponse(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'private, no-store',
      },
    })
  }

  // Build .zip archive (README.md, manifest.json, sections/**/*.md, saved-bookmarks.md, media/*)
  const enc = new TextEncoder()
  const zipEntries: ZipEntry[] = []

  const readme = [
    `# ${prefs.bosTitle}`,
    prefs.bosSubtitle ? `_${prefs.bosSubtitle}_` : '',
    '',
    `Exported on ${today} from The Old Church with the Purple Door.`,
    '',
    `- **Entries:** ${entries.length}`,
    `- **Sections:** ${sections.length}`,
    `- **Saved Bookmarks:** ${bookmarks.length}`,
    `- **Uploaded Media Files:** ${uploadSummary.uploads.length}`,
    '',
    '## Sections',
    ...sections.map((s, i) => `${i + 1}. ${s.name}${s.archivedAt ? ' (archived)' : ''}`),
    '',
  ]
    .filter(line => line !== undefined)
    .join('\n')

  zipEntries.push({ name: `${rootSlug}/README.md`, data: enc.encode(readme) })

  const manifest = {
    exportedAt: new Date().toISOString(),
    title: prefs.bosTitle,
    subtitle: prefs.bosSubtitle,
    preferences: prefs,
    sections,
    entryCount: entries.length,
    bookmarkCount: bookmarks.length,
    uploads: uploadSummary.uploads,
    entries: entries.map(e => ({
      id: e.id,
      title: e.title,
      entryType: e.entryType,
      sectionId: e.sectionId,
      entryDate: e.entryDate,
      moonPhase: e.moonPhase,
      wheelDay: e.wheelDay,
      tags: e.tags,
      linkedEntryIds: e.linkedEntryIds,
      guildLinks: e.guildLinks,
      attachments: e.attachments.map(a => ({ uploadId: a.uploadId, title: a.upload.title, kind: a.upload.kind })),
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    })),
  }
  zipEntries.push({ name: `${rootSlug}/manifest.json`, data: enc.encode(JSON.stringify(manifest, null, 2)) })

  for (const e of entries) {
    const sec = e.sectionId ? sectionMap.get(e.sectionId) : null
    const secFolder = sec ? `${sec.num}-${slugify(sec.name, 'section')}` : '00-unfiled'
    const datePrefix = (e.entryDate || e.createdAt.slice(0, 10)).slice(0, 10)
    const fileSlug = slugify(e.title || 'entry', e.id.slice(0, 8))
    const frontMatter = [
      '---',
      `title: ${yamlStr(e.title || 'Untitled Entry')}`,
      `section: ${yamlStr(sec?.name ?? 'Unfiled')}`,
      `entry_type: ${yamlStr(e.entryType)}`,
      `entry_date: ${yamlStr(datePrefix)}`,
      `moon_phase: ${yamlStr(e.moonPhase)}`,
      `wheel_day: ${yamlStr(e.wheelDay)}`,
      `tags: [${e.tags.map(t => yamlStr(t)).join(', ')}]`,
      `compendium_links: [${e.linkedEntryIds.map(id => yamlStr(id)).join(', ')}]`,
      `attachments: [${e.attachments.map(a => yamlStr(`media/${a.uploadId}-${a.upload.originalName || 'file'}`)).join(', ')}]`,
      '---',
      '',
      e.body || '',
      '',
    ].join('\n')
    zipEntries.push({
      name: `${rootSlug}/sections/${secFolder}/${datePrefix}-${fileSlug}.md`,
      data: enc.encode(frontMatter),
    })
  }

  const bookmarksMd = [
    '# Saved Purple Door Compendium & Community Bookmarks',
    '',
    ...(bookmarks.length
      ? bookmarks.map(b => `- **${b.targetKind}**: \`${b.targetId}\`${b.note ? ' — ' + b.note : ''}`)
      : ['_No bookmarks saved yet._']),
    '',
  ].join('\n')
  zipEntries.push({ name: `${rootSlug}/saved-bookmarks.md`, data: enc.encode(bookmarksMd) })

  // Include ready media files up to a safe cap (first 30 files / 40 MB combined per sync export request)
  let totalMedia = 0
  for (const u of uploadSummary.uploads.slice(0, 30)) {
    if (totalMedia + u.byteSize > 40 * 1024 * 1024) continue
    const bytesRes = await getMemberUploadBytes(u.id)
    if (bytesRes.ok) {
      totalMedia += bytesRes.bytes.length
      const fname = (u.originalName || 'file').replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80)
      zipEntries.push({
        name: `${rootSlug}/media/${u.id.slice(0, 8)}-${fname}`,
        data: bytesRes.bytes,
      })
    }
  }

  const zipBytes = buildZip(zipEntries)
  return new NextResponse(zipBytes as BodyInit, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${rootSlug}.zip"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
