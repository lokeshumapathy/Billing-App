import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/client'

function formatMoney(n) {
  return '₹' + Number(n ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function Dashboard() {
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const todayStr = new Date().toISOString().split('T')[0]
    api.getDailySummary(todayStr)
      .then(setSummary)
      .catch(() => setError('Could not reach the billing service. Make sure the backend app is running.'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div>
      <h1>Today's Summary</h1>
      <p style={{ color: 'var(--color-text-muted)', marginTop: 6 }}>
        {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
      </p>

      {error && (
        <div className="card" style={{ marginTop: 24, borderColor: 'var(--color-danger)', background: '#FCF3F0' }}>
          <strong style={{ color: 'var(--color-danger)' }}>Can't load summary.</strong>
          <p style={{ margin: '4px 0 0' }}>{error}</p>
        </div>
      )}

      {!error && (
        <div className="summary-grid">
          <SummaryCard label="Bills today" value={loading ? '—' : summary?.totalSales ?? 0} />
          <SummaryCard label="Revenue" value={loading ? '—' : formatMoney(summary?.totalRevenue)} accent />
          <SummaryCard label="Collected" value={loading ? '—' : formatMoney(summary?.totalCollected)} />
          <SummaryCard label="Outstanding" value={loading ? '—' : formatMoney(summary?.totalOutstanding)} warn />
        </div>
      )}

      <h2 style={{ marginTop: 36, marginBottom: 16 }}>Quick links</h2>
      <div className="quick-links">
        <Link to="/billing" className="quick-link">
          <span className="quick-link-title">New Sale</span>
          <span className="quick-link-desc">Start billing a customer</span>
        </Link>
        <Link to="/products" className="quick-link">
          <span className="quick-link-title">Products</span>
          <span className="quick-link-desc">Manage stock & prices</span>
        </Link>
        <Link to="/customers" className="quick-link">
          <span className="quick-link-title">Customers</span>
          <span className="quick-link-desc">Credit accounts & balances</span>
        </Link>
        <Link to="/sales" className="quick-link">
          <span className="quick-link-title">Sales History</span>
          <span className="quick-link-desc">Past bills & reports</span>
        </Link>
      </div>
    </div>
  )
}

function SummaryCard({ label, value, accent, warn }) {
  return (
    <div className="card summary-card">
      <div className="summary-label">{label}</div>
      <div
        className="summary-value"
        style={{ color: warn ? 'var(--color-accent)' : accent ? 'var(--color-primary-dark)' : 'var(--color-text)' }}
      >
        {value}
      </div>
    </div>
  )
}
