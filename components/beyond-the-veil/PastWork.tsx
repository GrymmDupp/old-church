import type { BtvProduct } from '@/lib/beyond-the-veil/types'

export default function PastWork({ pieces }: { pieces: BtvProduct[] }) {
  if (pieces.length === 0) return null
  return (
    <section aria-labelledby="maker-past-work-title" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div>
        <h2 id="maker-past-work-title">Past work</h2>
        <p className="btv-muted" style={{ margin: '6px 0 0' }}>
          These pieces are part of the maker&apos;s earlier work. They are not for sale.
        </p>
      </div>
      <div className="btv-grid">
        {pieces.map(piece => {
          const photo = piece.photos[0] ?? null
          return (
            <article key={piece.id} className="btv-card">
              <div className="btv-photo-frame">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt={piece.title} loading="lazy" />
                ) : (
                  <div className="btv-photo-placeholder" aria-label="Photo coming soon">
                    <span className="btv-photo-placeholder-title">Photo coming soon</span>
                    <span className="btv-photo-placeholder-sub">{piece.category}</span>
                  </div>
                )}
              </div>
              <div className="btv-card-body">
                <div className="btv-badges">
                  <span className="btv-badge">Past work</span>
                </div>
                <h3>{piece.title}</h3>
                {piece.story && <p className="btv-muted">{piece.story}</p>}
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
