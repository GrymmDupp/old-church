import { Almendra_Display } from 'next/font/google'
import SignupGate from './SignupGate'

// Fonts are downloaded at build time and served from this site (no font CDN at runtime).
const display = Almendra_Display({ weight: '400', subsets: ['latin'], display: 'swap', variable: '--font-arrival-display' })

export default function SignupPage() {
  return (
    <div className={`${display.variable}`} style={{ display: 'contents' }}>
      <SignupGate />
    </div>
  )
}
