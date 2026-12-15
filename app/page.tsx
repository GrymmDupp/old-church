export default function Home() {
  return (
    <main style={{ fontFamily: 'Georgia, serif', padding: '40px', maxWidth: '720px', margin: '0 auto', color: '#2c1810' }}>
      <h1 style={{ color: '#4a1942' }}>The Old Church with the Purple Door</h1>
      <p>Historic 1906 sanctuary · Horton, Michigan</p>
      <p>Public site for weddings, handfastings, and sacred ceremonies. App access is issued only after deposit is secured.</p>
      <ul style={{ lineHeight: 1.8 }}>
        <li><a href="/the-chapel" style={{ color: '#4a1942' }}>The Chapel</a></li>
        <li><a href="/the-gardens" style={{ color: '#4a1942' }}>The Gardens</a></li>
        <li><a href="/weddings" style={{ color: '#4a1942' }}>Weddings</a></li>
        <li><a href="/dashboard" style={{ color: '#4a1942' }}>Couple Dashboard (demo)</a></li>
        <li><a href="/admin" style={{ color: '#4a1942' }}>Owner Intake</a></li>
      </ul>
      <p style={{ marginTop: 32, fontSize: 14, color: '#666' }}>
        App prototype in progress: post-deposit couple view, guest share (venue info + photo upload), vendor logistics, and internal tracker.
      </p>
    </main>
  )
}
