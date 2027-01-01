import {
  BOS_THEMES,
  BOS_FONTS,
  BOS_TEXT_SIZES,
  type BosThemeKey,
  type BosFontKey,
  type BosTextSize,
} from '@/lib/community/bos'

export default function BosThemeWrapper({
  theme,
  font,
  textSize,
  reduceMotion,
  children,
}: {
  theme: BosThemeKey
  font: BosFontKey
  textSize: BosTextSize
  reduceMotion?: boolean
  children: React.ReactNode
}) {
  const t = BOS_THEMES[theme] ?? BOS_THEMES.candlelit_parchment
  const f = BOS_FONTS[font] ?? BOS_FONTS.serif
  const s = BOS_TEXT_SIZES[textSize] ?? BOS_TEXT_SIZES.m

  const style: React.CSSProperties = {
    ...(t.vars as unknown as React.CSSProperties),
    background: 'var(--bg)',
    color: 'var(--fg)',
    fontFamily: f.family,
    fontSize: s.size,
    letterSpacing: f.letterSpacing,
    lineHeight: f.lineHeight ?? '1.65',
    borderRadius: 12,
    padding: 'clamp(1rem, 3vw, 2rem)',
    border: '1px solid var(--line)',
    transition: reduceMotion ? 'none' : undefined,
  }

  return (
    <div data-bos-theme={theme} data-bos-font={font} style={style}>
      {children}
    </div>
  )
}
