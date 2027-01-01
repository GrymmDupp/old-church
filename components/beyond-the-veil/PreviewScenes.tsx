'use client'
import { useCallback } from 'react'
import StepInsideBeyondTheVeil from '@/components/community/scenes/BeyondTheVeil/StepInsideBeyondTheVeil'
import HoldItUpToTheLight from '@/components/community/scenes/BeyondTheVeil/HoldItUpToTheLight'
import type { BtvSceneProduct } from '@/components/community/scenes/BeyondTheVeil/types'

export default function PreviewScenes({
  mode,
  products,
  exitPath = '/beyond-the-veil',
}: {
  mode: 'step-inside' | 'hold-it-up'
  products: BtvSceneProduct[]
  exitPath?: string
}) {
  const leave = useCallback(() => {
    window.location.assign(exitPath)
  }, [exitPath])

  if (products.length === 0) {
    return (
      <section className="btv-panel">
        <h1>There are no pieces to show just yet.</h1>
        <p>Please come back when there are pieces on the shop shelves.</p>
        <a href="/beyond-the-veil">Return to the shop</a>
      </section>
    )
  }

  if (mode === 'step-inside') {
    return (
      <StepInsideBeyondTheVeil
        products={products}
        onSelectCategory={() => window.location.assign('/beyond-the-veil#btv-catalog-title')}
        onSkip={leave}
      />
    )
  }

  return <HoldItUpToTheLight product={products[0]} previewChoices={products} onClose={leave} />
}
