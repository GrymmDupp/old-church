
import type { ReactNode } from 'react'
import Md, { MarkdownInline } from './Md'

const BULLET = /^\s*(?:[-*+•●◦▪‣–—])\s+(.+?)\s*$/
const NUMBERED = /^\s*(\d+)[.)]\s+(.+?)\s*$/
const INGREDIENT_HEADING = /^\s*(?:#{1,4}\s+)?(?:\*\*)?(ingredients|materials|supplies|you will need|you['’]ll need|what you(?:['’]ll| will) need)(?:\*\*)?\s*:?\s*(?:\*\*)?\s*(.*)$/i
const SECTION_LINE = /^\s*(?:#{1,4}\s+|(?:\*\*)?(?:steps?|method|directions?|instructions?|preparation|notes?|safety|closing|cleanup)(?:\*\*)?\s*:)/i

type Line = { text: string; source: string; part?: boolean }
type Block = { kind: 'text' | 'ul' | 'ol'; lines: Line[]; start?: number }

function splitIngredients(s: string): string[] {
  const parts: string[] = []
  let current = ''
  let depth = 0
  for (const ch of s) {
    if (ch === '(' || ch === '[') depth++
    if ((ch === ')' || ch === ']') && depth > 0) depth--
    if ((ch === ',' || ch === ';') && depth === 0) {
      parts.push(current.trim())
      current = ''
    } else current += ch
  }
  parts.push(current.trim())
  return parts.filter(Boolean)
}

export default function BosEntryBody({
  body,
  markdown,
  suffix,
  partSuffix,
}: {
  body: string
  markdown: boolean
  suffix?: (line: string) => ReactNode
  partSuffix?: (line: string, part: string) => ReactNode
}) {
  const lines = (body ?? '').replace(/\r\n?/g, '\n').split('\n')
  const blocks: Block[] = []
  const add = (kind: Block['kind'], line: Line, start?: number) => {
    const last = blocks[blocks.length - 1]
    if (last && last.kind === kind) last.lines.push(line)
    else blocks.push({ kind, lines: [line], start })
  }

  let ingredients = false
  let ingredientStarted = false
  let ingredientBullets = false

  for (const line of lines) {
    const heading = line.match(INGREDIENT_HEADING)
    // A prose line such as "Ingredients should be fresh" is not a heading.
    const isHeading = heading && (
      !heading[2] ||
      /^[^:]*:/.test(line) ||
      /^\s*#{1,4}\s/.test(line)
    )
    if (isHeading && heading) {
      ingredients = false
      ingredientStarted = false
      ingredientBullets = false
      const rest = heading[2].trim()
      const inlineItems = rest ? splitIngredients(rest) : []
      if (rest && inlineItems.length > 1) {
        const colon = line.indexOf(':')
        const label = colon >= 0 ? line.slice(0, colon + 1).replace(/\*\*$/, '') : heading[1] + ':'
        const fixed = (label.match(/\*\*/g) ?? []).length % 2 === 1 ? label + '**' : label
        add('text', { text: fixed, source: '' })
        for (const item of inlineItems) add('ul', { text: item, source: line, part: true })
      } else {
        add('text', { text: line, source: line })
        if (!rest) ingredients = true
      }
      continue
    }

    if (!line.trim()) {
      if (ingredients && !ingredientStarted) continue
      ingredients = false
      add('text', { text: '', source: '' })
      continue
    }

    if (SECTION_LINE.test(line)) ingredients = false

    const bullet = line.match(BULLET)
    const numbered = line.match(NUMBERED)
    if (bullet) {
      if (ingredients) {
        ingredientStarted = true
        ingredientBullets = true
      }
      add('ul', { text: bullet[1], source: line })
      continue
    }
    if (numbered) {
      if (ingredients) {
        ingredientStarted = true
        ingredientBullets = true
      }
      add('ol', { text: numbered[2], source: line }, Number(numbered[1]))
      continue
    }

    if (ingredients && !ingredientBullets && !/:\s*(?:\*\*)?$/.test(line)) {
      ingredientStarted = true
      add('ul', { text: line.trim(), source: line })
      continue
    }

    ingredients = false
    add('text', { text: line, source: line })
  }

  return (
    <div className="bos-entry-body">
      {blocks.map((block, i) => {
        if (block.kind === 'text') {
          const content = block.lines.map(l => l.text).join('\n')
          if (!content.trim()) {
            return markdown ? null : <div key={i} aria-hidden="true" style={{ height: '0.6em' }} />
          }
          if (markdown) return <Md key={i} text={content} suffix={suffix} />
          const rows = [...block.lines]
          while (rows.length && !rows[0].text.trim()) rows.shift()
          while (rows.length && !rows[rows.length - 1].text.trim()) rows.pop()
          return (
            <p key={i} style={{ whiteSpace: 'pre-wrap', margin: i === 0 ? 0 : '0.6em 0 0' }}>
              {rows.map((l, j) => (
                <span key={j}>
                  {j > 0 ? '\n' : null}
                  {l.text}
                  {l.source ? suffix?.(l.source) : null}
                </span>
              ))}
            </p>
          )
        }

        const items = block.lines.map((l, j) => (
          <li key={j}>
            {markdown ? <MarkdownInline text={l.text} /> : l.text}
            {l.part && partSuffix ? partSuffix(l.source, l.text) : suffix?.(l.source)}
          </li>
        ))
        const style = { margin: '0.4em 0 0.6em', paddingLeft: '1.5em', listStylePosition: 'outside' as const }
        return block.kind === 'ol'
          ? <ol key={i} start={block.start} style={{ ...style, listStyleType: 'decimal' }}>{items}</ol>
          : <ul key={i} style={{ ...style, listStyleType: 'disc' }}>{items}</ul>
      })}
    </div>
  )
}
