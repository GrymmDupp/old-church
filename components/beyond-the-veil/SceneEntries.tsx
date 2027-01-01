import { showSceneEntries } from '@/lib/data/btv-scenes'
import { hasRealPhoto } from '@/lib/beyond-the-veil/photo-src'
import './scene-entries.css'

export async function SceneEntryCard() {
  if (!(await showSceneEntries())) return null
  return (
    <a className="btv-scene-entry" href="/beyond-the-veil/step-inside">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/community/scenes/beyond-the-veil/station-00-welcome-640.webp"
        alt="The doorway into Beyond the Veil"
        width={480}
        height={853}
      />
      <span className="btv-scene-entry-copy">
        <h2 className="btv-scene-entry-title">Step inside the shop</h2>
        <span className="btv-scene-entry-text">Come wander through our shelves at your own pace, and see what catches your eye.</span>
      </span>
    </a>
  )
}

export async function SceneProductButton({ slug, photos }: { slug: string; photos: string[] }) {
  if (!hasRealPhoto({ photos }) || !(await showSceneEntries())) return null
  return (
    <a className="btv-scene-product-button" href={'/beyond-the-veil/hold-it-up/' + encodeURIComponent(slug)}>
      Hold it up to the light
    </a>
  )
}
