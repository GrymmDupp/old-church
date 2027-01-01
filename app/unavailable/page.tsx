import SignOut from '@/components/SignOut'

export const dynamic = 'force-dynamic'

// Shown to couple accounts while weddings are hidden (lib/features.ts).
export default function Unavailable() {
  return (
    <div className="panel center" style={{ marginTop: 80 }}>
      <h1>Not available right now</h1>
      <p className="lede">This part of the app isn’t available at the moment. Please check back later or contact the church if you need anything.</p>
      <p><SignOut /></p>
    </div>
  )
}
