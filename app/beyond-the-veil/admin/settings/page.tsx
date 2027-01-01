import { getBtvViewerContext } from '@/lib/data/beyond-the-veil'
import { getBtvDisplaySettings } from '@/lib/beyond-the-veil/shop-settings'
import { saveDisplaySettingsAction } from './actions'

export const dynamic = 'force-dynamic'

export default async function AdminSettingsPage({ searchParams }: { searchParams?: { saved?: string } }) {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.isShopAdmin) {
    return <section className="btv-panel"><h1>Shop settings</h1><p>Please sign in with a shop admin account.</p></section>
  }
  const settings = await getBtvDisplaySettings()
  return (
    <>
      <p><a href="/beyond-the-veil/admin">Back to shop admin</a></p>
      <h1>Shop settings</h1>
      {searchParams?.saved === '1' && <p role="status">Shop settings are saved.</p>}
      <form action={saveDisplaySettingsAction} className="btv-panel btv-simple-form">
        <label>
          Hours
          <input name="hoursText" defaultValue={settings.hoursText} />
        </label>
        <label>
          Banner line
          <input name="bannerLine" defaultValue={settings.bannerLine} />
        </label>
        <label>
          <input type="checkbox" name="seasonalShelf" defaultChecked={settings.seasonalShelfEnabled} /> Show the seasonal shelf
        </label>
        <button type="submit" className="btv-btn">Save</button>
      </form>
    </>
  )
}
