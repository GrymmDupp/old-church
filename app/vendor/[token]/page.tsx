export default function VendorView({ params }: { params: { token: string } }) {
  return (
    <main style={{ fontFamily: 'Georgia, serif', maxWidth: 800, margin: '0 auto', padding: '40px 20px', color: '#2c1810', background: '#faf8f5', minHeight: '100vh' }}>
      <header style={{ textAlign: 'center', marginBottom: 40 }}>
        <h1 style={{ color: '#4a1942', margin: 0 }}>Vendor Expectations</h1>
        <p>The Old Church with the Purple Door</p>
      </header>

      <section style={{ background: '#fff', padding: 24, borderRadius: 8, marginBottom: 24, border: '1px solid #e8e0d8' }}>
        <h2 style={{ color: '#4a1942', marginTop: 0 }}>What to Expect</h2>
        <ul style={{ lineHeight: 1.8 }}>
          <li><strong>Address:</strong> 101 Main Street, Horton, MI 49246</li>
          <li><strong>Load-in:</strong> Coordinate arrival window with the couple or Grymm/Gussy.</li>
          <li><strong>Parking:</strong> Street parking available; limited space for larger vehicles.</li>
          <li><strong>Historic space:</strong> Please protect floors, stained glass, and original features. No tape on walls or pews.</li>
          <li><strong>Timeline:</strong> Ceremony details and any reception block will be confirmed closer to the date.</li>
          <li><strong>Contact:</strong> Primary coordination through the couple’s app or gussyandgrymm@gmail.com</li>
        </ul>
      </section>

      <section style={{ background: '#fff', padding: 24, borderRadius: 8, border: '1px solid #e8e0d8' }}>
        <h2 style={{ color: '#4a1942', marginTop: 0 }}>Notes for This Event</h2>
        <p>Specific load-in times, setup notes, and any custom requests will appear here once finalized by the couple and venue.</p>
      </section>

      <p style={{ textAlign: 'center', marginTop: 32, fontSize: 14, color: '#666' }}>
        Limited view for vendors. Full couple details stay private.
      </p>
    </main>
  )
}
