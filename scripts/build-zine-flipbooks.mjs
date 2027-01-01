#!/usr/bin/env node
// Builds interactive-flipbook page images for the Purple Door eZine.
//
// Reads data/community/purple-door/source/Zine_Issues.json, checks every listed Drive file over HTTP,
// downloads each publicly reachable PDF (Google Docs are exported as PDF), renders every page with
// pdftoppm (poppler-utils) and saves optimized WebP pages plus a small cover thumbnail under
// public/community/zines/<issue-slug>/<file-key>/page-01.webp ...
// Writes data/community/purple-door/zine-flipbooks.json (issue -> files -> page count, cover, page URLs).
// Files that are not shared publicly are recorded as "coming-soon"; re-run the script after Drive
// sharing is turned on and they are picked up automatically.
//
// Usage: node scripts/build-zine-flipbooks.mjs [--force] [--height=1200] [--quality=78]
//   --force  re-render files even when the cached PDF and pages already exist.
// Downloaded PDFs are cached in .cache/zines/ (git-ignored) so re-runs do not re-download.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const force = args.includes('--force')
const num = (name, d) => { const a = args.find(x => x.startsWith('--' + name + '=')); return a ? Number(a.split('=')[1]) : d }
const HEIGHT = num('height', 1200)
const QUALITY = num('quality', 78)
const THUMB_H = 420

const srcPath = path.join(root, 'data/community/purple-door/source/Zine_Issues.json')
const outJson = path.join(root, 'data/community/purple-door/zine-flipbooks.json')
const outRoot = path.join(root, 'public/community/zines')
const cacheDir = path.join(root, '.cache/zines')
const tmpRoot = path.join(root, '.cache/zines-render')
fs.mkdirSync(cacheDir, { recursive: true })
fs.mkdirSync(outRoot, { recursive: true })

const issues = JSON.parse(fs.readFileSync(srcPath, 'utf8'))
const slugOf = id => id.replace(/^zine--/, '')
const driveId = url => (url.match(/\/d\/([\w-]+)/) || url.match(/[?&]id=([\w-]+)/) || [])[1] || null

function parseFiles(s) {
  return String(s || '').split('\n').map(l => l.trim()).filter(Boolean).map(line => {
    const m = line.match(/^([^:]+):\s*(\S+)/)
    const kind = m ? m[1].trim() : 'file'
    const href = m ? m[2] : line
    return { kind, href, id: driveId(href), isDoc: /docs\.google\.com\/document/.test(href) }
  })
}

async function get(url) {
  const res = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (old-church zine flipbook builder)' } })
  const buf = Buffer.from(await res.arrayBuffer())
  return { status: res.status, type: res.headers.get('content-type') || '', buf }
}
const isPdf = buf => buf.subarray(0, 5).toString('latin1') === '%PDF-'

async function fetchFile(f) {
  if (!f.id) return { public: false, reason: 'no Drive id' }
  if (f.isDoc) {
    const r = await get('https://docs.google.com/document/d/' + f.id + '/export?format=pdf')
    if (isPdf(r.buf)) return { public: true, pdf: r.buf }
    return { public: false, reason: 'doc export HTTP ' + r.status }
  }
  let r = await get('https://drive.google.com/uc?export=download&id=' + f.id)
  if (isPdf(r.buf)) return { public: true, pdf: r.buf }
  const html = r.buf.toString('utf8')
  // Large public files show a virus-scan interstitial with a download form; submit it.
  if (/download-form/.test(html) && /name="confirm"/.test(html)) {
    const uuid = (html.match(/name="uuid" value="([^"]+)"/) || [])[1]
    r = await get('https://drive.usercontent.google.com/download?id=' + f.id + '&export=download&confirm=t' + (uuid ? '&uuid=' + uuid : ''))
    if (isPdf(r.buf)) return { public: true, pdf: r.buf }
  }
  return { public: false, reason: r.status === 401 || r.status === 403 ? 'not shared (HTTP ' + r.status + ')' : 'sign-in page (HTTP ' + r.status + ')' }
}

function pdfPages(file) {
  const out = execFileSync('pdfinfo', [file], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  return Number((out.match(/^Pages:\s+(\d+)/m) || [])[1] || 0)
}

const py = [
  'import sys, os',
  'from PIL import Image',
  'src_dir, dst_dir, quality, thumb_h = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])',
  'os.makedirs(dst_dir, exist_ok=True)',
  "pngs = sorted(f for f in os.listdir(src_dir) if f.endswith('.png'))",
  'for i, f in enumerate(pngs, 1):',
  "    im = Image.open(os.path.join(src_dir, f)).convert('RGB')",
  "    im.save(os.path.join(dst_dir, 'page-%02d.webp' % i), 'WEBP', quality=quality, method=6)",
  '    if i == 1:',
  '        t = im.copy(); t.thumbnail((thumb_h, thumb_h), Image.LANCZOS)',
  "        t.save(os.path.join(dst_dir, 'cover.webp'), 'WEBP', quality=80, method=6)",
  'print(len(pngs))',
].join('\n')

function render(pdf, dst) {
  const tmp = path.join(tmpRoot, crypto.randomBytes(4).toString('hex'))
  fs.mkdirSync(tmp, { recursive: true })
  try {
    execFileSync('pdftoppm', ['-scale-to-y', String(HEIGHT), '-png', pdf, path.join(tmp, 'p')], { stdio: ['ignore', 'ignore', 'inherit'] })
    fs.rmSync(dst, { recursive: true, force: true })
    execFileSync('python3', ['-c', py, tmp, dst, String(QUALITY), String(THUMB_H)], { stdio: ['ignore', 'ignore', 'inherit'] })
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

const dirSize = d => fs.existsSync(d) ? fs.readdirSync(d).reduce((n, f) => n + fs.statSync(path.join(d, f)).size, 0) : 0
const pageFiles = d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => /^page-\d+\.webp$/.test(f)).sort() : []

function fileLabel(f, files) {
  const base = f.isDoc ? 'Google Doc' : 'PDF'
  if (/full-size/i.test(f.kind)) return 'PDF (full-size)'
  const same = files.filter(x => x.isDoc === f.isDoc && !/full-size/i.test(x.kind))
  return same.length > 1 ? base + ' ' + (same.indexOf(f) + 1) : base
}

const manifest = { source: 'Purple Door Database Keeper Zine_Issues.json', builtWith: { height: HEIGHT, quality: QUALITY }, issues: [] }
const summary = []
for (const z of issues) {
  const slug = slugOf(z.id)
  const files = parseFiles(z.files)
  const out = { id: z.id, slug, title: String(z.title || '').trim(), edition: String(z.edition || '').trim(), issueMonth: z.issue_month || '', appReady: String(z.app_ready).toUpperCase() === 'Y', files: [] }
  let n = 0
  for (const f of files) {
    n++
    const key = (f.isDoc ? 'doc' : 'pdf') + '-' + (f.id || String(n)).slice(0, 8)
    const dst = path.join(outRoot, slug, key)
    const cached = path.join(cacheDir, (f.id || slug + n) + '.pdf')
    let res
    try { res = await fetchFile(f) } catch (e) { res = { public: false, reason: 'fetch failed: ' + e.message, error: true } }
    const rec = { key, fileId: f.id, kind: f.isDoc ? 'doc' : 'pdf', label: fileLabel(f, files), href: f.href }
    const keepRendered = () => {
      const pages = pageFiles(dst)
      const base = '/community/zines/' + slug + '/' + key + '/'
      Object.assign(rec, { status: 'ready', public: true, pageCount: pages.length, cover: base + 'cover.webp', pages: pages.map(p => base + p), bytes: dirSize(dst) })
      summary.push({ slug, key, pages: pages.length, bytes: rec.bytes })
    }
    if (res.public) {
      const sha = crypto.createHash('sha1').update(res.pdf).digest('hex')
      const prevSha = fs.existsSync(cached) ? crypto.createHash('sha1').update(fs.readFileSync(cached)).digest('hex') : null
      fs.writeFileSync(cached, res.pdf)
      const expected = pdfPages(cached)
      if (force || prevSha !== sha || pageFiles(dst).length !== expected || !fs.existsSync(path.join(dst, 'cover.webp'))) {
        process.stdout.write('render ' + slug + '/' + key + ' (' + expected + ' pages)\n')
        render(cached, dst)
      }
      keepRendered()
    } else if (res.error && pageFiles(dst).length) {
      keepRendered()
      rec.note = res.reason
    } else {
      fs.rmSync(dst, { recursive: true, force: true })
      Object.assign(rec, { status: 'coming-soon', public: false, reason: res.reason })
    }
    out.files.push(rec)
  }
  const issueDir = path.join(outRoot, slug)
  if (fs.existsSync(issueDir) && fs.readdirSync(issueDir).length === 0) fs.rmSync(issueDir, { recursive: true })
  out.status = out.files.some(f => f.status === 'ready') ? 'ready' : 'coming-soon'
  manifest.issues.push(out)
}
const known = new Set(manifest.issues.map(i => i.slug))
for (const d of fs.readdirSync(outRoot)) if (!known.has(d)) fs.rmSync(path.join(outRoot, d), { recursive: true })

manifest.issues.sort((a, b) => (b.issueMonth || '0000').localeCompare(a.issueMonth || '0000'))
const allFiles = manifest.issues.flatMap(i => i.files)
manifest.counts = {
  issues: manifest.issues.length,
  files: allFiles.length,
  filesReady: allFiles.filter(f => f.status === 'ready').length,
  filesComingSoon: allFiles.filter(f => f.status !== 'ready').length,
  issuesReady: manifest.issues.filter(i => i.status === 'ready').length,
  pages: summary.reduce((n, s) => n + s.pages, 0),
  bytes: summary.reduce((n, s) => n + s.bytes, 0),
}
fs.writeFileSync(outJson, JSON.stringify(manifest, null, 1) + '\n')
fs.rmSync(tmpRoot, { recursive: true, force: true })
for (const s of summary) console.log(s.slug + '/' + s.key, s.pages, 'pages', (s.bytes / 1048576).toFixed(2), 'MB')
console.log(JSON.stringify(manifest.counts))
