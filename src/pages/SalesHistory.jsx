import { useEffect, useState } from 'react'
import api, { UnitType, PaymentStatus } from '../api/client'

function formatMoney(n) {
  return '₹' + Number(n ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function statusBadge(status, isVoided) {
  if (isVoided) return <span className="badge badge-unpaid">Voided</span>
  if (status === PaymentStatus.Paid) return <span className="badge badge-paid">Paid</span>
  if (status === PaymentStatus.PartiallyPaid) return <span className="badge badge-partial">Partial</span>
  return <span className="badge badge-unpaid">Unpaid</span>
}

export default function SalesHistory() {
  const [sales, setSales] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedSale, setSelectedSale] = useState(null)
  const [voidingId, setVoidingId] = useState(null)

  function load() {
    setLoading(true)
    api.getSales()
      .then(setSales)
      .catch(() => setError('Could not load sales history. Check that the backend is running.'))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  async function handleVoid(sale) {
    const reason = window.prompt(`Void bill #${sale.id} for ${formatMoney(sale.finalAmount)}?\n\nThis restores stock and reverses any customer balance impact.\n\nOptional reason:`)
    if (reason === null) return // cancelled

    setVoidingId(sale.id)
    try {
      await api.voidSale(sale.id, reason || undefined)
      load()
      setSelectedSale(null)
    } catch (err) {
      alert(err?.response?.data ?? 'Could not void this sale.')
    } finally {
      setVoidingId(null)
    }
  }

  return (
    <div>
      <h1>Sales History</h1>

      {error && (
        <div className="card" style={{ marginTop: 20, borderColor: 'var(--color-danger)', background: '#FCF3F0' }}>
          <strong style={{ color: 'var(--color-danger)' }}>{error}</strong>
        </div>
      )}

      <div className="card" style={{ marginTop: 20 }}>
        {loading ? (
          <p style={{ color: 'var(--color-text-muted)' }}>Loading...</p>
        ) : sales.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)' }}>No sales recorded yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Bill #</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Payment mode</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {sales.map(s => (
                <tr key={s.id} style={s.isVoided ? { opacity: 0.55 } : undefined}>
                  <td>#{s.id}</td>
                  <td>{new Date(s.saleDate).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td>{s.customer?.name ?? 'Walk-in Customer'}</td>
                  <td>{formatMoney(s.finalAmount)}</td>
                  <td>{formatMoney(s.amountPaid)}</td>
                  <td>{s.paymentMode}</td>
                  <td>{statusBadge(s.paymentStatus, s.isVoided)}</td>
                  <td style={{ display: 'flex', gap: 6 }}>
                    <button className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 13 }} onClick={() => setSelectedSale(s)}>View</button>
                    {!s.isVoided && (
                      <button
                        className="btn btn-danger"
                        style={{ padding: '4px 10px', fontSize: 13 }}
                        disabled={voidingId === s.id}
                        onClick={() => handleVoid(s)}
                      >
                        {voidingId === s.id ? 'Voiding...' : 'Void'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selectedSale && (
        <div className="modal-overlay" onClick={() => setSelectedSale(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2 style={{ marginBottom: 6 }}>Bill #{selectedSale.id}</h2>
            <p style={{ color: 'var(--color-text-muted)', fontSize: 13, marginBottom: 16 }}>
              {new Date(selectedSale.saleDate).toLocaleString('en-IN')} · {selectedSale.customer?.name ?? 'Walk-in Customer'}
              {selectedSale.isVoided && <span style={{ color: 'var(--color-danger)', fontWeight: 600 }}> · VOIDED</span>}
            </p>

            <table>
              <thead>
                <tr><th>Item</th><th>Qty</th><th>Subtotal</th></tr>
              </thead>
              <tbody>
                {selectedSale.items.map(item => (
                  <tr key={item.id}>
                    <td>{item.product?.name}</td>
                    <td>{item.product?.unitType === UnitType.Loose ? `${item.quantity} g` : `${item.quantity} ${item.product?.unitLabel || 'pc'}`}</td>
                    <td>{formatMoney(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="checkout-summary-row" style={{ marginTop: 12 }}>
              <span>Item total</span><span>{formatMoney(selectedSale.totalAmount)}</span>
            </div>
            {selectedSale.roundOffAdjustment !== 0 && (
              <div className="checkout-summary-row">
                <span>Round off</span><span>{selectedSale.roundOffAdjustment > 0 ? '+' : ''}{formatMoney(selectedSale.roundOffAdjustment)}</span>
              </div>
            )}
            <div className="checkout-summary-row total-final">
              <span>Total</span><span>{formatMoney(selectedSale.finalAmount)}</span>
            </div>
            <div className="checkout-summary-row">
              <span>Paid ({selectedSale.paymentMode})</span><span>{formatMoney(selectedSale.amountPaid)}</span>
            </div>
            {selectedSale.changeReturned > 0 && (
              <div className="checkout-summary-row"><span>Change returned</span><span>{formatMoney(selectedSale.changeReturned)}</span></div>
            )}

            {selectedSale.isVoided && selectedSale.voidReason && (
              <p style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 12 }}>
                Void reason: {selectedSale.voidReason}
              </p>
            )}

            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setSelectedSale(null)}>Close</button>
              {!selectedSale.isVoided && (
                <button className="btn btn-danger" onClick={() => handleVoid(selectedSale)}>Void this sale</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
