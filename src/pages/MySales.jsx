import { useEffect, useState } from 'react'
import api from '../api/client'

function formatMoney(n) {
  return '₹' + Number(n ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function MySales() {
  const [sales, setSales] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [voidingId, setVoidingId] = useState(null)

  function load() {
    setLoading(true)
    api.getMyRecentSales()
      .then(setSales)
      .catch(() => setError('Could not load your sales. Check that the backend is running.'))
      .finally(() => setLoading(false))
  }
  useEffect(load, [])

  async function handleVoid(sale) {
    const reason = window.prompt(`Void bill #${sale.id} for ${formatMoney(sale.finalAmount)}?\n\nThis puts the stock back. Optional reason:`)
    if (reason === null) return
    setVoidingId(sale.id)
    try {
      await api.voidSale(sale.id, reason || undefined)
      load()
    } catch (err) {
      alert(err?.response?.data ?? 'Could not void this sale.')
    } finally {
      setVoidingId(null)
    }
  }

  return (
    <div>
      <h1>My Sales Today</h1>
      <p style={{ color: 'var(--color-text-muted)', marginTop: 6 }}>
        Bills you made today. If you made a mistake, you can void a bill here.
      </p>

      {error && <p style={{ color: 'var(--color-danger)', marginTop: 16 }}>{error}</p>}

      <div className="card" style={{ marginTop: 20 }}>
        {loading ? (
          <p style={{ color: 'var(--color-text-muted)' }}>Loading...</p>
        ) : sales.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)' }}>You haven't made any sales today yet.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Bill #</th><th>Time</th><th>Customer</th><th>Items</th><th>Total</th><th>Mode</th><th></th></tr>
            </thead>
            <tbody>
              {sales.map(s => (
                <tr key={s.id} style={s.isVoided ? { opacity: 0.5 } : undefined}>
                  <td>#{s.id}</td>
                  <td>{new Date(s.saleDate).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</td>
                  <td>{s.customerName}</td>
                  <td>{s.itemCount}</td>
                  <td>{formatMoney(s.finalAmount)}</td>
                  <td>{s.paymentMode}</td>
                  <td>
                    {s.isVoided
                      ? <span className="badge badge-unpaid">Voided</span>
                      : <button className="btn btn-danger" style={{ padding: '4px 10px', fontSize: 13 }}
                          disabled={voidingId === s.id} onClick={() => handleVoid(s)}>
                          {voidingId === s.id ? 'Voiding...' : 'Void'}
                        </button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
