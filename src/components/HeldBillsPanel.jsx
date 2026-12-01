import { useEffect, useState } from 'react'
import api, { UnitType } from '../api/client'

export default function HeldBillsPanel({ onClose, onResume }) {
  const [bills, setBills] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getHeldBills().then(setBills).catch(() => setBills([])).finally(() => setLoading(false))
  }, [])

  async function handleDiscard(id) {
    await api.deleteHeldBill(id)
    setBills(prev => prev.filter(b => b.id !== id))
  }

  async function handleResume(bill) {
    // Fetch full product details for each held item so the cart can be reconstructed
    const productDetails = await Promise.all(
      bill.items.map(i => api.getProduct(i.productId).catch(() => null))
    )
    const cartLines = bill.items
      .map((i, idx) => productDetails[idx] ? { product: productDetails[idx], quantity: i.quantity } : null)
      .filter(Boolean)

    onResume({ cartLines, priceType: bill.priceType, customerId: bill.customerId })
    await api.deleteHeldBill(bill.id)
  }

  return (
    <div className="modal-overlay">
      <div className="modal modal-wide">
        <h2 style={{ marginBottom: 16 }}>Held Bills</h2>

        {loading && <p style={{ color: 'var(--color-text-muted)' }}>Loading...</p>}
        {!loading && bills.length === 0 && (
          <p style={{ color: 'var(--color-text-muted)' }}>No bills on hold.</p>
        )}

        {bills.map(bill => (
          <div key={bill.id} className="held-bill-item">
            <div>
              <strong>{bill.customerName}</strong>
              <div className="held-bill-meta">
                {bill.items.length} item{bill.items.length !== 1 ? 's' : ''} · {new Date(bill.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                {bill.note ? ` · ${bill.note}` : ''}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-secondary" style={{ padding: '6px 12px' }} onClick={() => handleDiscard(bill.id)}>Discard</button>
              <button className="btn btn-primary" style={{ padding: '6px 12px' }} onClick={() => handleResume(bill)}>Resume</button>
            </div>
          </div>
        ))}

        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}
