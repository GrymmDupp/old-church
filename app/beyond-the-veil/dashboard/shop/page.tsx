import { getBtvViewerContext, getMakerDashboardData } from '@/lib/data/beyond-the-veil'
import { updateMakerShopAction } from '@/app/beyond-the-veil/actions'
import MakerLinkField from '@/components/beyond-the-veil/MakerLinkField'
import { publicMakerLinks } from '@/lib/beyond-the-veil/maker-links'

export const dynamic = 'force-dynamic'

export default async function MyShopPage({ searchParams }: { searchParams?: { notice?: string } }) {
  const viewer = await getBtvViewerContext()
  if (!viewer.maker) return <section className="btv-panel"><h1>My shop page</h1><p>Please sign in to your shop first.</p></section>
  const { shop } = await getMakerDashboardData(viewer.maker.id)

  return (
    <>
      <p><a href="/beyond-the-veil/dashboard">Back to Maker Studio</a></p>
      <h1>My shop page</h1>
      {searchParams?.notice === 'shop-saved' && <p role="status">Your shop page is saved.</p>}
      <form action={updateMakerShopAction} className="btv-panel btv-simple-form">
        <input type="hidden" name="returnTo" value="shop" />
        <div className="btv-field">
          <label htmlFor="shopName">Shop name</label>
          <input id="shopName" name="shopName" required defaultValue={shop?.name ?? viewer.maker.studioName} />
        </div>
        <div className="btv-field">
          <label htmlFor="logo">Photo or logo</label>
          {shop?.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shop.logoUrl} alt="Your current shop photo" style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 16 }} />
          )}
          <input id="logo" name="logo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" />
        </div>
        <div className="btv-field">
          <label htmlFor="shopBio">Story</label>
          <MakerLinkField id="shopBio" name="shopBio" label="" multiline defaultValue={shop?.description ?? viewer.maker.bio ?? ''} />
        </div>
        <details className="btv-more">
          <summary>More options</summary>
          {([
            ['facebook', 'facebookUrl', 'Facebook'],
            ['instagram', 'instagramUrl', 'Instagram'],
            ['tiktok', 'tiktokUrl', 'TikTok'],
            ['website', 'websiteUrl', 'Personal website'],
          ] as const).map(([key, field, label]) => (
            <MakerLinkField key={key} id={field} name={field} label={label} defaultValue={publicMakerLinks(viewer.maker?.externalLinks ?? {})[key] ?? ''} />
          ))}
        </details>
        <button type="submit" className="btv-btn">Save</button>
      </form>
    </>
  )
}
