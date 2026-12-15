'use client'

import { useState } from 'react'

export default function GuestView({ params }: { params: { token: string } }) {
  const [uploads, setUploads] = useState<{ name: string; caption: string }[]>([])
  const [name, setName] = useState('')
  const [caption, setCaption] = useState('')

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name) return
    setUploads([...uploads, { name, caption }])
    setName('')
    setCaption('')
    alert('Photo noted! (In production this uploads to the couple’s private album.)')
  }

  return (
    <main style={{ fontFamily: 'Georgia, serif', maxWidth: 800, margin: '0 auto', padding: '40px 20px', color: '#2c1810', background: '#faf8f5', minHeight: '100vh' }}>
      <header style={{ textAlign: 'center', marginBottom: 40 }}>
        <h1 style={{ color: '#4a1942', margin: 0 }}>Welcome to The Old Church</h1>
        <p>with the Purple Door · Horton, Michigan</p>
      </header>

      <section style={{ background: '#fff', padding: 24, borderRadius: 8, marginBottom: 24, border: '1px solid #e8e0d8' }}>
        <h2 style={{ color: '#4a1942', marginTop: 0 }}>Venue Info</h2>
        <p><strong>Address:</strong> 101 Main Street, Horton, MI 49246</p>
        <p><strong>Parking:</strong> Street parking along Main Street and nearby lots. Please arrive 15–20 minutes early.</p>
        <p><strong>Rules:</strong> Respect the historic space. No confetti or glitter. Alcohol only if arranged with the couple. Photos welcome — please share them below!</p>
      </section>

      <section style={{ background: '#fff', padding: 24, borderRadius: 8, marginBottom: 24, border: '1px solid #e8e0d8' }}>
        <h2 style={{ color: '#4a1942', marginTop: 0 }}>Share Your Photos</h2>
        <form onSubmit={handleUpload} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ padding: 10, border: '1px solid #ccc', borderRadius: 4 }}
            required
          />
          <input
            placeholder="Caption (optional)"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            style={{ padding: 10, border: '1px solid #ccc', borderRadius: 4 }}
          />
          <input type="file" accept="image/*" style={{ padding: 8 }} />
          <button type="submit" style={{ background: '#4a1942', color: '#fff', padding: '12px', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
            Upload Photo
          </button>
        </form>
        {uploads.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <strong>Recent uploads:</strong>
            <ul>{uploads.map((u, i) => <li key={i}>{u.name}: {u.caption || 'photo'}</li>)}</ul>
          </div>
        )}
      </section>

      <p style={{ textAlign: 'center', fontSize: 14, color: '#666' }}>
        Shared for guests of the couple. Photos go to their private album.
      </p>
    </main>
  )
}
