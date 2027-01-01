import { checkOfficeAccess } from '@/lib/data/admin'

export const dynamic = 'force-dynamic'

// Office shell: a slim top bar shown on every /admin page with the way out into the community app.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const office = await checkOfficeAccess()
  return (
    <>
      {office.ok && (
        <div className="admin-office-bar" role="navigation" aria-label={office.role === 'steward' ? 'Steward Office' : 'Owner Office'}>
          <div className="admin-office-bar-inner">
            <a href="/admin" className="admin-office-home">
              {office.role === 'steward' ? 'Steward Office' : 'Owner Office'}
            </a>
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
