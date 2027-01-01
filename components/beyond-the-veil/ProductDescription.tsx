import type { CSSProperties } from 'react'

type Block =
  | { kind: 'paragraph'; lines: string[] }
  | { kind: 'list'; items: string[] };

export default function ProductDescription({ text }: { text: string }) {
  const blocks: Block[] = []
  let current: Block | null = null

  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim()
    if (!line) {
      current = null
      continue
    }
    const bullet = /^-\s+(.+)$/.exec(line)
    if (bullet) {
      if (!current || current.kind !== 'list') {
        current = { kind: 'list', items: [] }
        blocks.push(current)
      }
      current.items.push(bullet[1])
    } else {
      if (!current || current.kind !== 'paragraph') {
        current = { kind: 'paragraph', lines: [] }
        blocks.push(current)
      }
      current.lines.push(line)
    }
  }

  const style: CSSProperties = {
    display: 'grid',
    gap: 12,
    fontFamily: 'var(--font-body, Newsreader, Georgia, serif)',
    overflowWrap: 'anywhere',
  }

  return (
    <div style={style}>
      {blocks.map((block, i) =>
        block.kind === 'list' ? (
          <ul key={i} style={{ margin: 0, paddingLeft: '1.5em', listStyleType: 'disc', listStylePosition: 'outside' }}>
            {block.items.map((item, j) => <li key={j} style={{ display: 'list-item', margin: '4px 0' }}>{item}</li>)}
          </ul>
        ) : (
          <p key={i} style={{ margin: 0 }}>
            {block.lines.map((line, j) => (
              <span key={j}>
                {j > 0 && <br />}
                {line}
              </span>
            ))}
          </p>
        ),
      )}
    </div>
  )
}
