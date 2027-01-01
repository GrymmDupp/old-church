import { getBtvViewerContext, getShopAdminDashboardData } from '@/lib/data/beyond-the-veil'
import { updateOrderAdminAction } from '@/app/admin/shop/actions'

export const dynamic = 'force-dynamic'

const STATUS: Record<string, string> = {
  new: 'New',
  confirmed: 'Confirmed',
  ready_for_pickup: 'Ready for pickup',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export default async function AdminQuestionsPage() {
  const viewer = await getBtvViewerContext()
  if (!viewer.signedIn || !viewer.isShopAdmin) {
    return <section className="btv-panel"><h1>Questions &amp; reservations</h1><p>Please sign in with a shop admin account.</p></section>
  }
  const { orders } = await getShopAdminDashboardData()
  return (
    <>
      <p><a href="/beyond-the-veil/admin">Back to shop admin</a></p>
      <h1>Questions &amp; reservations</h1>
      {orders.length === 0 ? (
        <section className="btv-panel"><p style={{ margin: 0 }}>No questions or reservations have come in yet.</p></section>
      ) : orders.map(order => (
        <section key={order.id} className="btv-panel">
          <h2>{order.productTitle ?? 'A piece'}</h2>
          <p>From {order.buyerName} · <a href={'mailto:' + order.buyerEmail}>{order.buyerEmail}</a></p>
          {order.buyerNote && <p>{order.buyerNote}</p>}
          <form action={updateOrderAdminAction} className="btv-simple-form">
            <input type="hidden" name="orderId" value={order.id} />
            <label>
              Where things stand
              <select name="status" defaultValue={order.status}>
                {Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <button type="submit" className="btv-btn">Save</button>
          </form>
        </section>
      ))}
    </>
  )
}
