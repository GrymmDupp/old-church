import type { ReactNode } from 'react'
import { PURPLE, LINE, link } from './ui'

// Tiny markdown for the host's own event copy: headings, bullets, tables, **bold**, *italic*, [links](url). No raw HTML.
function inline(s: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)]+\))/g
  let last = 0; let m: RegExpExecArray | null; let k = 0
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index))
    const t = m[0]
    if (t.startsWith('**')) out.push(<strong key={k++}>{t.slice(2, -2)}</strong>)
    else if (t.startsWith('[')) { const mm = t.match(/\[([^\]]+)\]\((https?:[^)]+)\)/)!; out.push(<a key={k++} href={mm[2]} style={link} target="_blank" rel="noreferrer">{mm[1]}</a>) }
    else out.push(<em key={k++}>{t.slice(1, -1)}</em>)
    last = m.index + t.length
  }
  if (last < s.length) out.push(s.slice(last))
  return out
}

export default function Md({ text, suffix }: { text: string; suffix?: (line: string) => ReactNode }) {
  const end = (line: string) => suffix ? suffix(line) : null
  const blocks = text.split(/\n{2,}/)
  return (
    <div>
      {blocks.map((b, i) => {
        const lines = b.split('\n').filter(l => l.trim())
        if (!lines.length) return null
        if (lines.every(l => /^\s*[*-]\s+/.test(l))) return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[*-]\s+/, ''))}{end(l)}</li>)}</ul>
        if (lines.every(l => l.trim().startsWith('|'))) {
          const tableLines = lines.filter(l => !/^\|\s*:?-+/.test(l))
          const rows = tableLines.map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()))
          return (
            <table key={i} style={{ borderCollapse: 'collapse', width: '100%', margin: '8px 0' }}>
              <tbody>{rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k} style={{ border: '1px solid ' + LINE, padding: 6, fontWeight: j === 0 ? 600 : 400 }}>{inline(c)}{k === r.length - 1 ? end(tableLines[j]) : null}</td>)}</tr>)}</tbody>
            </table>
          )
        }
        const h = lines[0].match(/^(#{1,4})\s+\**(.+?)\**\s*$/)
        if (h && lines.length === 1) return <h3 key={i} style={{ color: PURPLE, margin: '18px 0 6px' }}>{h[2]}{end(lines[0])}</h3>
        return <p key={i}>{lines.map((l, j) => <span key={j}>{j ? <br /> : null}{inline(l.replace(/^#{1,4}\s+/, ''))}{end(l)}</span>)}</p>
      })}
    </div>
  )
}

export function MarkdownInline({ text }: { text: string }) {
  return <>{inline(text)}</>
}
