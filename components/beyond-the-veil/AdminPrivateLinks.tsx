export type PrivateLink = { field: string; url: string }

export default function AdminPrivateLinks({ links }: { links: PrivateLink[] }) {
  const unique = links.filter((link, i) => link?.url && links.findIndex(other => other?.url === link.url) === i)
  if (!unique.length) return null
  return (
    <details style={{ marginTop: 10, color: '#dfd0df', fontSize: 15, overflowWrap: 'anywhere', fontFamily: '"Newsreader", Georgia, serif' }}>
      <summary style={{ cursor: 'pointer' }}>Private outside store links ({unique.length}) — only the shop team can see these</summary>
      <ul style={{ margin: '8px 0 0', paddingLeft: 22 }}>
        {unique.map(link => <li key={link.url}>{link.url}</li>)}
      </ul>
    </details>
  )
}
