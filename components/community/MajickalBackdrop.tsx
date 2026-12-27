import type React from 'react'

// Living Purple Door backdrop for the community pages (Grymm, Dec 26 2026):
// ground is the purple wash from www.theoldchurchwiththepurpledoor.com (Grymm: "emulate that"), with the
// breathing candlelit aura, twinkling stars, drifting gold/lavender motes, and low-opacity
// arcane + botanical filigree with a hidden Nyx spider and cobweb in the lower-left corner.
// Pure CSS + inline SVG, no scripts. Fixed, clipped and click-through so it never widens the page.
// Hidden while the Field Notes Quick-Hide cover is up (see globals.css :has rule).

function Sprig({ x, y, rotate = 0, scale = 1, flip = false }: { x: number; y: number; rotate?: number; scale?: number; flip?: boolean }) {
  const leaves = [0, 1, 2, 3, 4]
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${flip ? -scale : scale} ${scale})`} fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round">
      <path d="M0 0 C 6 -30, 4 -70, 14 -120" />
      {leaves.map(i => {
        const t = i / 5
        const px = 3 + t * 8
        const py = -18 - i * 20
        return (
          <g key={i}>
            <path d={`M${px} ${py} C ${px + 12} ${py - 4}, ${px + 20} ${py - 12}, ${px + 22} ${py - 22} C ${px + 12} ${py - 20}, ${px + 4} ${py - 12}, ${px} ${py} Z`} />
            <path d={`M${px - 1} ${py - 8} C ${px - 12} ${py - 12}, ${px - 19} ${py - 20}, ${px - 20} ${py - 30} C ${px - 10} ${py - 28}, ${px - 3} ${py - 20}, ${px - 1} ${py - 8} Z`} />
          </g>
        )
      })}
      <circle cx="14" cy="-124" r="2.2" />
    </g>
  )
}

function EightStar({ x, y, r, rotate = 0 }: { x: number; y: number; r: number; rotate?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`} fill="none" stroke="currentColor" strokeWidth="1" strokeLinejoin="round">
      <path d={`M0 ${-r} L${r * 0.28} ${-r * 0.28} L${r} 0 L${r * 0.28} ${r * 0.28} L0 ${r} L${-r * 0.28} ${r * 0.28} L${-r} 0 L${-r * 0.28} ${-r * 0.28} Z`} />
      <path d={`M0 ${-r * 0.62} L${r * 0.62} 0 L0 ${r * 0.62} L${-r * 0.62} 0 Z`} transform="rotate(45)" opacity=".7" />
      <circle r={r * 0.12} />
    </g>
  )
}

function Crescent({ x, y, r, rotate = 0 }: { x: number; y: number; r: number; rotate?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`} fill="none" stroke="currentColor" strokeWidth="1.1">
      <path d={`M${r * 0.35} ${-r} A ${r} ${r} 0 1 0 ${r * 0.35} ${r} A ${r * 0.78} ${r * 0.78} 0 1 1 ${r * 0.35} ${-r} Z`} />
    </g>
  )
}

// Nyx: a small spider resting on a fine corner cobweb. Understated on purpose.
function NyxCorner() {
  const rings = [26, 48, 72, 98, 126]
  const spokes = [0, 15, 30, 45, 60, 75, 90]
  return (
    <svg className="mj-nyx" viewBox="0 0 150 150" width="150" height="150" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="0.7" strokeLinecap="round">
        {spokes.map(a => {
          const rad = (a * Math.PI) / 180
          return <path key={a} d={`M0 150 L${(Math.cos(rad) * 150).toFixed(1)} ${(150 - Math.sin(rad) * 150).toFixed(1)}`} />
        })}
        {rings.map(r => (
          <path key={r} d={spokes.slice(0, -1).map((a, i) => {
            const a1 = (a * Math.PI) / 180
            const a2 = (spokes[i + 1] * Math.PI) / 180
            const sag = r * 0.9
            const x1 = Math.cos(a1) * r, y1 = 150 - Math.sin(a1) * r
            const x2 = Math.cos(a2) * r, y2 = 150 - Math.sin(a2) * r
            const am = ((a + spokes[i + 1]) / 2) * Math.PI / 180
            const cx = Math.cos(am) * sag, cy = 150 - Math.sin(am) * sag
            return `${i === 0 ? `M${x1.toFixed(1)} ${y1.toFixed(1)}` : ''} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`
          }).join(' ')} />
        ))}
        {/* thread the spider hangs from */}
        <path d="M0 150 L62 88" opacity=".6" />
      </g>
      {/* spider body + legs, sitting on the 45° spoke */}
      <g transform="translate(66 84) rotate(45)" fill="currentColor" stroke="currentColor" strokeWidth="0.8" strokeLinecap="round">
        <ellipse cx="0" cy="3.2" rx="3.4" ry="4.6" />
        <circle cx="0" cy="-2.6" r="2.1" />
        <g fill="none">
          <path d="M-1.5 -1 C -6 -5, -9 -4, -12 -8" /><path d="M1.5 -1 C 6 -5, 9 -4, 12 -8" />
          <path d="M-2 0.5 C -7 -1, -11 0, -14 -3" /><path d="M2 0.5 C 7 -1, 11 0, 14 -3" />
          <path d="M-2 2.5 C -7 3, -11 5, -13 8" /><path d="M2 2.5 C 7 3, 11 5, 13 8" />
          <path d="M-1.6 4.5 C -6 7, -8 10, -9 14" /><path d="M1.6 4.5 C 6 7, 8 10, 9 14" />
        </g>
      </g>
    </svg>
  )
}

export default function MajickalBackdrop() {
  return (
    <div className="majickal-backdrop" aria-hidden="true">
      {/* The website's own purple wash (local copy of the Squarespace background art),
          with the same 15% dark-brown overlay the site lays over it. */}
      <div className="mj-wash" />
      <div className="mj-wash-overlay" />
      <div className="mj-aura mj-aura-violet" />
      <div className="mj-aura mj-aura-dust" />
      <div className="mj-aura mj-aura-gold" />
      <div className="mj-vignette" />
      <div className="mj-stars">
        <span className="mj-star" style={{ left: '3%', top: '18%', animationDuration: '3s', animationDelay: '-0.0s' }} />
        <span className="mj-star" style={{ left: '8%', top: '64%', animationDuration: '4s', animationDelay: '-0.7s' }} />
        <span className="mj-star" style={{ left: '12%', top: '33%', animationDuration: '5s', animationDelay: '-1.4s' }} />
        <span className="mj-star" style={{ left: '17%', top: '86%', animationDuration: '6s', animationDelay: '-2.1s' }} />
        <span className="mj-star" style={{ left: '22%', top: '9%', animationDuration: '7s', animationDelay: '-2.8s' }} />
        <span className="mj-star" style={{ left: '27%', top: '52%', animationDuration: '3s', animationDelay: '-3.5s' }} />
        <span className="mj-star" style={{ left: '31%', top: '74%', animationDuration: '4s', animationDelay: '-4.2s' }} />
        <span className="mj-star" style={{ left: '36%', top: '27%', animationDuration: '5s', animationDelay: '-4.9s' }} />
        <span className="mj-star" style={{ left: '41%', top: '91%', animationDuration: '6s', animationDelay: '-5.6s' }} />
        <span className="mj-star" style={{ left: '46%', top: '44%', animationDuration: '7s', animationDelay: '-0.3s' }} />
        <span className="mj-star" style={{ left: '52%', top: '16%', animationDuration: '3s', animationDelay: '-1.0s' }} />
        <span className="mj-star" style={{ left: '56%', top: '68%', animationDuration: '4s', animationDelay: '-1.7s' }} />
        <span className="mj-star" style={{ left: '61%', top: '36%', animationDuration: '5s', animationDelay: '-2.4s' }} />
        <span className="mj-star" style={{ left: '66%', top: '82%', animationDuration: '6s', animationDelay: '-3.1s' }} />
        <span className="mj-star" style={{ left: '71%', top: '58%', animationDuration: '7s', animationDelay: '-3.8s' }} />
        <span className="mj-star" style={{ left: '76%', top: '21%', animationDuration: '3s', animationDelay: '-4.5s' }} />
        <span className="mj-star" style={{ left: '81%', top: '70%', animationDuration: '4s', animationDelay: '-5.2s' }} />
        <span className="mj-star" style={{ left: '86%', top: '40%', animationDuration: '5s', animationDelay: '-5.9s' }} />
        <span className="mj-star" style={{ left: '91%', top: '12%', animationDuration: '6s', animationDelay: '-0.6s' }} />
        <span className="mj-star" style={{ left: '95%', top: '55%', animationDuration: '7s', animationDelay: '-1.3s' }} />
        <span className="mj-star" style={{ left: '6%', top: '95%', animationDuration: '3s', animationDelay: '-2.0s' }} />
        <span className="mj-star" style={{ left: '38%', top: '6%', animationDuration: '4s', animationDelay: '-2.7s' }} />
        <span className="mj-star" style={{ left: '63%', top: '4%', animationDuration: '5s', animationDelay: '-3.4s' }} />
        <span className="mj-star" style={{ left: '84%', top: '94%', animationDuration: '6s', animationDelay: '-4.1s' }} />
        <span className="mj-star" style={{ left: '48%', top: '80%', animationDuration: '7s', animationDelay: '-4.8s' }} />
        <span className="mj-star" style={{ left: '14%', top: '48%', animationDuration: '3s', animationDelay: '-5.5s' }} />
        <span className="mj-star" style={{ left: '73%', top: '8%', animationDuration: '4s', animationDelay: '-0.2s' }} />
        <span className="mj-star" style={{ left: '25%', top: '18%', animationDuration: '5s', animationDelay: '-0.9s' }} />
        <span className="mj-star" style={{ left: '58%', top: '94%', animationDuration: '6s', animationDelay: '-1.6s' }} />
        <span className="mj-star" style={{ left: '34%', top: '60%', animationDuration: '7s', animationDelay: '-2.3s' }} />
      </div>
      <div className="mj-motes">
        <span className="mj-mote mj-mote-g" style={{ left: '4%', top: '78%', width: 3, height: 3, animationDuration: '18s', animationDelay: '0s', '--dx': '14px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-l" style={{ left: '9%', top: '40%', width: 2, height: 2, animationDuration: '22s', animationDelay: '-6s', '--dx': '-10px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-g" style={{ left: '14%', top: '92%', width: 4, height: 4, animationDuration: '16s', animationDelay: '-3s', '--dx': '18px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-l" style={{ left: '19%', top: '60%', width: 2, height: 2, animationDuration: '24s', animationDelay: '-12s', '--dx': '8px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-g" style={{ left: '24%', top: '30%', width: 3, height: 3, animationDuration: '14s', animationDelay: '-8s', '--dx': '-14px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-l" style={{ left: '29%', top: '85%', width: 2, height: 2, animationDuration: '20s', animationDelay: '-2s', '--dx': '12px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-g" style={{ left: '34%', top: '50%', width: 3, height: 3, animationDuration: '19s', animationDelay: '-15s', '--dx': '-8px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-g" style={{ left: '39%', top: '95%', width: 2, height: 2, animationDuration: '23s', animationDelay: '-9s', '--dx': '16px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-l" style={{ left: '44%', top: '22%', width: 4, height: 4, animationDuration: '17s', animationDelay: '-4s', '--dx': '-12px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-g" style={{ left: '49%', top: '70%', width: 2, height: 2, animationDuration: '21s', animationDelay: '-11s', '--dx': '10px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-l" style={{ left: '54%', top: '38%', width: 3, height: 3, animationDuration: '15s', animationDelay: '-7s', '--dx': '-16px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-g" style={{ left: '59%', top: '88%', width: 2, height: 2, animationDuration: '24s', animationDelay: '-18s', '--dx': '14px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-g" style={{ left: '64%', top: '55%', width: 4, height: 4, animationDuration: '18s', animationDelay: '-1s', '--dx': '-10px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-l" style={{ left: '69%', top: '14%', width: 2, height: 2, animationDuration: '22s', animationDelay: '-13s', '--dx': '12px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-g" style={{ left: '74%', top: '80%', width: 3, height: 3, animationDuration: '16s', animationDelay: '-5s', '--dx': '-14px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-l" style={{ left: '79%', top: '46%', width: 2, height: 2, animationDuration: '20s', animationDelay: '-10s', '--dx': '8px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-g" style={{ left: '84%', top: '90%', width: 3, height: 3, animationDuration: '23s', animationDelay: '-16s', '--dx': '-8px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-l" style={{ left: '88%', top: '28%', width: 2, height: 2, animationDuration: '14s', animationDelay: '-3s', '--dx': '16px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-g" style={{ left: '92%', top: '66%', width: 4, height: 4, animationDuration: '19s', animationDelay: '-8s', '--dx': '-12px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-l" style={{ left: '96%', top: '84%', width: 2, height: 2, animationDuration: '21s', animationDelay: '-14s', '--dx': '10px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-g" style={{ left: '7%', top: '12%', width: 2, height: 2, animationDuration: '17s', animationDelay: '-9s', '--dx': '12px' } as React.CSSProperties} />
        <span className="mj-mote mj-mote-l" style={{ left: '57%', top: '8%', width: 3, height: 3, animationDuration: '24s', animationDelay: '-20s', '--dx': '-10px' } as React.CSSProperties} />
      </div>

      {/* Subtle Rose Copper Page 3 vine borders anchored to the outer viewport edges */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="mj-vine mj-vine-tl" src="/planner-2027/borders/vine-corner-top-left-rose-copper.webp" alt="" decoding="async" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="mj-vine mj-vine-tr" src="/planner-2027/borders/vine-border-right-rose-copper.webp" alt="" decoding="async" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="mj-vine mj-vine-bl" src="/planner-2027/borders/vine-corner-bottom-left-rose-copper.webp" alt="" decoding="async" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="mj-vine mj-vine-br" src="/planner-2027/borders/vine-corner-bottom-right-rose-copper.webp" alt="" decoding="async" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="mj-vine mj-vine-edge-l" src="/planner-2027/borders/vine-border-left-rose-copper.webp" alt="" decoding="async" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="mj-vine mj-vine-edge-b" src="/planner-2027/borders/vine-border-bottom-rose-copper.webp" alt="" decoding="async" />

      {/* Top-right: crescent moon, eight-pointed star and a rosemary-like sprig */}
      <svg className="mj-filigree mj-filigree-tr" viewBox="0 0 260 260" width="260" height="260" focusable="false">
        <g fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round">
          <path d="M260 18 C 210 22, 170 40, 140 78" opacity=".55" />
          <path d="M242 0 C 236 40, 214 70, 180 92" opacity=".4" />
        </g>
        <Crescent x={196} y={62} r={26} rotate={-30} />
        <EightStar x={128} y={40} r={11} />
        <EightStar x={232} y={128} r={7} rotate={20} />
        <Sprig x={150} y={250} rotate={-28} scale={0.95} />
        <Sprig x={214} y={262} rotate={-8} scale={0.7} flip />
      </svg>

      {/* Bottom-right: botanical sprigs and a small star */}
      <svg className="mj-filigree mj-filigree-br" viewBox="0 0 240 240" width="240" height="240" focusable="false">
        <Sprig x={150} y={240} rotate={-18} scale={1.05} />
        <Sprig x={196} y={244} rotate={6} scale={0.8} flip />
        <Sprig x={236} y={150} rotate={62} scale={0.7} />
        <EightStar x={96} y={196} r={9} />
        <Crescent x={70} y={140} r={14} rotate={40} />
      </svg>

      {/* Top-left: faint crescent and star */}
      <svg className="mj-filigree mj-filigree-tl" viewBox="0 0 200 200" width="200" height="200" focusable="false">
        <Crescent x={44} y={52} r={20} rotate={200} />
        <EightStar x={104} y={30} r={8} />
        <Sprig x={8} y={190} rotate={24} scale={0.75} />
      </svg>

      <NyxCorner />
    </div>
  )
}
