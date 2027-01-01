'use client'

import { useState } from 'react'
import { createClaimLinkAction, revokeClaimLinkAction } from '@/app/admin/shop/claim-actions'

export type ClaimLinkRow = {
  key: string
  shopId: string
  makerId: string | null
  shopAdminId: string | null
  intendedRole: 'maker_owner' | 'shop_admin'
  shopName: string
  personName: string
  status: string
  activeClaimId: string | null
  claimed: boolean
}

export default function ClaimLinksAdmin({ rows }: { rows: ClaimLinkRow[] }) {
  const [fresh, setFresh] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState('')

  return (
    <div>
      <p style={{ color: '#dfd0df', marginTop: 0 }}>
        Create a one-time link for a maker to claim their shop. The full link is shown only once, right after you create it. Creating a new link turns off the previous unused one.
      </p>
      {message && <p role="status">{message}</p>}
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 12 }}>
        {rows.map(row => (
          <li key={row.key} style={{ borderBottom: '1px solid rgba(212,164,150,0.2)', paddingBottom: 12 }}>
            <strong>{row.shopName}</strong>
            <div style={{ color: '#dfd0df', fontSize: 14 }}>{row.personName}</div>
            <div style={{ marginTop: 4 }}>{row.status}</div>
            {!row.claimed && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                <button
                  type="button"
                  disabled={busy === row.key}
                  onClick={async () => {
                    setBusy(row.key)
                    setMessage('')
                    const result = await createClaimLinkAction({
                      shopId: row.shopId,
                      makerId: row.makerId,
                      shopAdminId: row.shopAdminId,
                      intendedRole: row.intendedRole,
                    })
                    setBusy('')
                    if (!result.ok || !result.link) {
                      setMessage(result.message || 'The claim link could not be created.')
                      return
                    }
                    setFresh(prev => ({ ...prev, [row.key]: result.link as string }))
                  }}
                >
                  {row.activeClaimId ? 'Regenerate' : 'Create link'}
                </button>
                {row.activeClaimId && (
                  <button
                    type="button"
                    disabled={busy === row.key}
                    onClick={async () => {
                      setBusy(row.key)
                      const result = await revokeClaimLinkAction(row.activeClaimId as string)
                      setBusy('')
                      setMessage(result.ok ? 'That claim link has been turned off.' : (result.message || 'That link could not be revoked.'))
                      if (result.ok) setFresh(prev => {
                        const next = { ...prev }
                        delete next[row.key]
                        return next
                      })
                    }}
                  >
                    Revoke
                  </button>
                )}
              </div>
            )}
            {fresh[row.key] && (
              <div style={{ marginTop: 8 }}>
                <p style={{ margin: '0 0 6px' }}>Copy this link now. It will not be shown again.</p>
                <input readOnly value={fresh[row.key]} style={{ width: '100%', marginBottom: 6 }} />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(fresh[row.key])
                      setMessage('The claim link was copied.')
                    } catch {
                      setMessage('Please copy the link from the box.')
                    }
                  }}
                >
                  Copy
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
