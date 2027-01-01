import type { Metadata } from 'next'
import { btvSocialMetadata } from '@/lib/beyond-the-veil/metadata'
import { getBtvViewerContext } from '@/lib/data/beyond-the-veil'
import { applyMakerAction } from '../actions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Become a Maker · Beyond the Veil',
  description: 'Apply to open your own maker storefront at Beyond the Veil in Horton, Michigan.',
  ...btvSocialMetadata(
    'Become a Maker · Beyond the Veil',
    'Apply to open your own maker storefront at Beyond the Veil in Horton, Michigan.',
    '/beyond-the-veil/apply',
  ),
}

export default async function BecomeAMakerPage() {
  const viewer = await getBtvViewerContext()

  if (!viewer.signedIn) {
    return (
      <section className="btv-panel" style={{ maxWidth: 680 }}>
        <h1>Become a maker at Beyond the Veil</h1>
        <p style={{ margin: 0 }}>
          Anybody can apply to sell their handcrafted work here. Please sign in with your community account first so we can connect your storefront to you.
        </p>
        <div className="btv-filters">
          <a href="/login" className="btv-btn">Sign in to apply</a>
          <a href="/beyond-the-veil" className="btv-btn btv-btn-secondary">Back to the shop</a>
        </div>
      </section>
    )
  }

  if (viewer.maker) {
    return (
      <section className="btv-panel" style={{ maxWidth: 680 }}>
        <h1>Your maker storefront</h1>
        <p style={{ margin: 0 }}>
          You have already applied as <strong>{viewer.maker.studioName}</strong> ({viewer.maker.town}).
          Current status: <strong>{viewer.maker.approvalStatus}</strong>.
        </p>
        {viewer.isArtisanGuildMember && (
          <p className="btv-muted">
            Your account is in the Artisan Guild, so your storefront automatically carries the Purple Door Artisan badge.
          </p>
        )}
        <div className="btv-filters">
          <a href="/beyond-the-veil/dashboard" className="btv-btn">Open Maker Studio</a>
          {viewer.maker.approvalStatus === 'approved' && (
            <a href={'/beyond-the-veil/makers/' + encodeURIComponent(viewer.maker.slug)} className="btv-btn btv-btn-secondary">
              View public storefront
            </a>
          )}
        </div>
      </section>
    )
  }

  return (
    <section style={{ maxWidth: 720, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="btv-hero">
        <h1>Become a maker</h1>
        <p className="btv-hero-lead">
          Anyone can apply to sell handcrafted goods through Beyond the Veil. Share a few details about your studio and what you make. Once approved by our shop team, you will have your own storefront page and listing tools.
        </p>
        {viewer.isArtisanGuildMember && (
          <p style={{ margin: 0, color: '#d4a496' }}>
            You are a member of the Artisan Guild — your storefront will automatically display the Purple Door Artisan badge.
          </p>
        )}
      </div>

      <form action={applyMakerAction} className="btv-panel">
        <div className="btv-field">
          <label htmlFor="displayName">Your name (as you want shoppers to see it)</label>
          <input id="displayName" name="displayName" required defaultValue={viewer.displayName ?? ''} placeholder="For example: Jessica Wilson" />
        </div>

        <div className="btv-field">
          <label htmlFor="studioName">Studio or shop name</label>
          <input id="studioName" name="studioName" required placeholder="For example: LadyJayneStudio" />
        </div>

        <div className="btv-field">
          <label htmlFor="town">Town and state (town only — never your street address)</label>
          <input id="town" name="town" required placeholder="For example: Hanover, MI" />
        </div>

        <div className="btv-field">
          <label htmlFor="craftLanes">What do you make? (comma-separated)</label>
          <input id="craftLanes" name="craftLanes" placeholder="Botanical soap, fused glass, herbal tea blends, fine art prints" />
        </div>

        <div className="btv-field">
          <label htmlFor="bio">About you and your craft</label>
          <textarea id="bio" name="bio" placeholder="Tell neighbors a little about how you make your work and what inspires you." />
        </div>

        <div className="btv-field">
          <label htmlFor="marketsSchedule">Markets or craft shows you attend (optional)</label>
          <input id="marketsSchedule" name="marketsSchedule" placeholder="Farmers markets, holistic fairs, or Beyond the Veil events" />
        </div>

        <div className="btv-field">
          <label htmlFor="etsyUrl">Existing Etsy link (optional)</label>
          <input id="etsyUrl" name="etsyUrl" type="url" placeholder="https://www.etsy.com/shop/..." />
        </div>

        <div className="btv-field">
          <label htmlFor="facebookUrl">Facebook page or craft profile (optional)</label>
          <input id="facebookUrl" name="facebookUrl" type="url" placeholder="https://facebook.com/..." />
        </div>

        <button type="submit" className="btv-btn">Submit maker application</button>
      </form>
    </section>
  )
}
