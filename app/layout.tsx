import './globals.css'
import { getSession } from '@/lib/auth/session'
import { roleHome } from '@/lib/auth/access'

export const metadata = {
  title: 'The Old Church with the Purple Door',
  description: 'Member and booking app for The Old Church with the Purple Door, Horton, Michigan.',
  themeColor: '#1e0c23',
}

// Fonts come from the same Google Fonts families the two template sites use.
const FONTS = 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Outfit:wght@400;500;600&display=swap'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let session: Awaited<ReturnType<typeof getSession>> = null
  try { session = await getSession() } catch { session = null }
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={FONTS} />
      </head>
      <body>
        <a href="#main" className="sr-skip" style={{ position: 'absolute', left: -9999 }}>Skip to content</a>
        <header className="site-header">
          <div className="site-header-inner">
            <a href="/" className="site-title">The Old Church w/ The Purple Door</a>
            <nav className="site-nav" aria-label="Account">
              {session
                ? <><a href={roleHome(session.role)}>My home</a><form action="/auth/signout" method="post" style={{ display: 'inline' }}><button type="submit" className="linkish">Sign out</button></form></>
                : <a href="/login">Sign in</a>}
            </nav>
          </div>
        </header>
        <main id="main" className="site-main">{children}</main>
        <footer className="site-footer">The Old Church with the Purple Door · Horton, Michigan</footer>
      </body>
    </html>
  )
}
