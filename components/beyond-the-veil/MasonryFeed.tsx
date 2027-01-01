'use client'

import { useState } from 'react'
import ProductCard from '@/components/beyond-the-veil/ProductCard'
import type { BtvProduct } from '@/lib/beyond-the-veil/types'

const PAGE = 12

export default function MasonryFeed({ products }: { products: BtvProduct[] }) {
  const [shown, setShown] = useState(PAGE)
  const visible = products.slice(0, shown)
  return (
    <div>
      <div className="btv-masonry">
        {visible.map(product => (
          <div key={product.id} className="btv-masonry-item">
            <ProductCard product={product} masonry />
          </div>
        ))}
      </div>
      {shown < products.length && (
        <div className="btv-show-more">
          <button type="button" className="btv-btn btv-btn-secondary" onClick={() => setShown(n => n + PAGE)}>
            Show more
          </button>
          <p className="btv-muted">Showing {visible.length} of {products.length} pieces.</p>
        </div>
      )}
    </div>
  )
}
