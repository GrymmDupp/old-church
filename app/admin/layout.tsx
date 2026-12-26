import { checkAdmin } from '@/lib/data/admin'

export const dynamic = 'force-dynamic'

// Owner area shell: a slim top bar shown on every /admin page with the way out into the community app.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await checkAdmin()
  return (
    <>
      {admin.ok && (
        <div className="admin-office-bar" role="navigation" aria-label="Owner area">
          <div className="admin-office-bar-inner">
            <a href="/admin" className="admin-office-home">Owner area</a>
            <a href="/community" className="office-switch" title="Step out of the office and use the community app">
              <span aria-hidden="true">✦</span> Leave My Office <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      )}
      {children}
    </>
  )
}
