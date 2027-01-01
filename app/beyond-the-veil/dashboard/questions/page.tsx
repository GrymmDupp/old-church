import { BTV_BARTER_ENABLED } from '@/lib/beyond-the-veil/types'
import { getBtvViewerContext, getMakerDashboardData } from '@/lib/data/beyond-the-veil'
import { updateMakerOrderStatusAction } from '@/app/beyond-the-veil/actions'

export const dynamic = 'force-dynamic'

const STATUS: Record<string, string> = {
  new: 'New',
  confirmed: 'Confirmed',
  ready_for_pickup: 'Ready for pickup',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export default async function QuestionsPage() {
  const viewer = await getBtvViewerContext()
  if (!viewer.maker) return <section className="btv-panel"><h1>Questions &amp; reservations</h1><p>Please sign in to your shop first.</p></section>
  const { orders } = await getMakerDashboardData(viewer.maker.id)

  return (
    <>
      <p><a href="/beyond-the-veil/dashboard">Back to Maker Studio</a></p>
      <h1>Questions &amp; reservations</h1>
      {orders.length === 0 ? (
        <section className="btv-panel"><p style={{ margin: 0 }}>No one has written yet. When a shopper asks a question or reserves a piece, it will show up here.</p></section>
      ) : orders.map(order => (
        <section key={order.id} className="btv-panel">
          <h2>{order.productTitle ?? 'A piece'}</h2>
          <p>From {order.buyerName}</p>
          <p><a href={'mailto:' + order.buyerEmail}>{order.buyerEmail}</a>{order.buyerPhone ? ' · ' + order.buyerPhone : ''}</p>
          {order.buyerNote && <p>{order.buyerNote}</p>}
          {BTV_BARTER_ENABLED && order.tradeOfferDetails && <p>{order.tradeOfferDetails}</p>}
          <form action={updateMakerOrderStatusAction} className="btv-simple-form">
            <input type="hidden" name="orderId" value={order.id} />
            <input type="hidden" name="returnTo" value="questions" />
            <label>
              Where things stand
              <select name="status" defaultValue={order.status}>
                {Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label>
              Private note
              <input name="staffNote" defaultValue={order.staffNote ?? ''} />
            </label>
            <button type="submit" className="btv-btn">Save</button>
          </form>
        </section>
      ))}
    </>
  )
}
