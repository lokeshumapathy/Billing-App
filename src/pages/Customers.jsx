import { useEffect, useMemo, useState } from 'react'
import api, { CustomerType } from '../api/client'
import ConfirmDialog from '../components/ConfirmDialog'
import Toast from '../components/Toast'
import { useAuth } from '../auth/AuthContext'

function money(n) {
  return '₹' + Number(n ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function dateTime(d) {
  return new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

// Closes a modal when Escape is pressed (unless it is busy saving)
function useEscape(onClose, disabled) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape' && !disabled) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, disabled])
}

/* ---------------- Add / Edit ---------------- */
function CustomerModal({ customer, onClose, onSaved }) {
  const isEdit = !!customer
  const [form, setForm] = useState({
    name: customer?.name ?? '',
    phone: customer?.phone ?? '',
    customerType: customer?.customerType ?? CustomerType.Retail,
    isCreditCustomer: customer?.isCreditCustomer ?? false,
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  useEscape(onClose, saving)

  function set(field, value) { setForm(f => ({ ...f, [field]: value })) }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    if (!form.name.trim()) return setError('Enter the customer name.')
    const phone = form.phone.trim()
    if (phone && !/^\+?[0-9 -]{7,15}$/.test(phone)) return setError('Phone number should be 7–15 digits (spaces, - and a leading + are fine).')

    const payload = {
      name: form.name.trim(),
      phone: phone || null,
      customerType: form.customerType,
      isCreditCustomer: form.isCreditCustomer,
    }
    setSaving(true)
    try {
      if (isEdit) await api.updateCustomer(customer.id, payload)
      else await api.createCustomer(payload)
      onSaved(isEdit ? `${payload.name} updated.` : `${payload.name} added.`)
    } catch (err) {
      setError(typeof err?.response?.data === 'string' ? err.response.data : 'Could not save the customer. Check that the backend is running.')
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay">
      <form className="modal" style={{ width: 460 }} onSubmit={handleSubmit}>
        <h2 style={{ marginBottom: 16 }}>{isEdit ? 'Edit customer' : 'Add customer'}</h2>
        <div className="form-grid">
          <div>
            <label className="field-label">Name</label>
            <input type="text" value={form.name} onChange={e => set('name', e.target.value)} autoFocus />
          </div>
          <div>
            <label className="field-label">Phone (optional)</label>
            <input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} />
          </div>
          <div>
            <label className="field-label">Customer type</label>
            <div className="price-toggle" style={{ display: 'inline-flex' }}>
              <button type="button" className={'toggle-btn' + (form.customerType === CustomerType.Retail ? ' active' : '')}
                onClick={() => set('customerType', CustomerType.Retail)}>Retail</button>
              <button type="button" className={'toggle-btn' + (form.customerType === CustomerType.Wholesale ? ' active' : '')}
                onClick={() => set('customerType', CustomerType.Wholesale)}>Wholesale</button>
            </div>
          </div>
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
            <input type="checkbox" checked={form.isCreditCustomer}
              onChange={e => set('isCreditCustomer', e.target.checked)} style={{ marginTop: 4, width: 'auto' }} />
            <span>
              <strong>Buys on credit</strong>
              <div className="form-hint">Can take goods now and pay later (daily or monthly). Their balance is tracked here.</div>
            </span>
          </label>
          {error && <div className="form-error">{error}</div>}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
        </div>
      </form>
    </div>
  )
}

/* ---------------- Record payment ---------------- */
function PaymentModal({ customer, onClose, onSaved }) {
  const balance = Number(customer.runningBalance)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  useEscape(onClose, saving)

  const amt = Number(amount)
  const valid = amount !== '' && !Number.isNaN(amt) && amt > 0
  const after = balance - (valid ? amt : 0)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!valid) return setError('Enter an amount greater than zero.')
    setSaving(true)
    setError(null)
    try {
      await api.recordPayment({ customerId: customer.id, amount: amt, note: note.trim() || null })
      onSaved(`Payment of ${money(amt)} recorded for ${customer.name}.`)
    } catch (err) {
      setError(typeof err?.response?.data === 'string' ? err.response.data : 'Could not record the payment.')
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay">
      <form className="modal" style={{ width: 420 }} onSubmit={handleSubmit}>
        <h2 style={{ marginBottom: 4 }}>Record payment</h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: 14, marginBottom: 16 }}>{customer.name}</p>

        <div className="checkout-summary-row">
          <span>Currently owes</span>
          <span className={balance > 0 ? 'amount-due' : undefined}>{money(balance)}</span>
        </div>

        <label className="field-label" style={{ marginTop: 14 }}>Amount received</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input type="number" min="0" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} autoFocus />
          {balance > 0 && (
            <button type="button" className="btn btn-secondary" style={{ whiteSpace: 'nowrap' }}
              onClick={() => setAmount(String(balance))}>Full balance</button>
          )}
        </div>

        {valid && (
          <p className="form-hint" style={{ marginTop: 8 }}>
            Balance after this payment: <strong>{money(after)}</strong>
            {after < 0 && ' — more than they owed, so the extra is kept as an advance.'}
          </p>
        )}

        <label className="field-label" style={{ marginTop: 14 }}>Note (optional)</label>
        <input type="text" value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. paid by UPI, September settlement" />

        {error && <div className="form-error" style={{ marginTop: 12 }}>{error}</div>}

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving || !valid}>{saving ? 'Saving...' : 'Record payment'}</button>
        </div>
      </form>
    </div>
  )
}

/* ---------------- Statement / ledger ---------------- */
function LedgerModal({ customer, onClose }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  useEscape(onClose, false)

  useEffect(() => {
    api.getLedger(customer.id).then(setData).catch(() => setError('Could not load the statement.'))
  }, [customer.id])

  const entries = data ? [...data.entries].reverse() : [] // newest first
  const lastBalance = data?.entries.length ? data.entries[data.entries.length - 1].balanceAfter : 0
  const mismatch = data && Math.abs(lastBalance - data.runningBalance) > 0.005

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ width: 760, maxWidth: '95vw' }} onClick={e => e.stopPropagation()}>
        <h2 style={{ marginBottom: 4 }}>{customer.name} — statement</h2>
        {data && (
          <p style={{ fontSize: 14, marginBottom: 4 }}>
            Balance now: <strong className={data.runningBalance > 0 ? 'amount-due' : undefined}>{money(data.runningBalance)}</strong>
          </p>
        )}
        {error && <p className="form-error">{error}</p>}
        {!data && !error && <p style={{ color: 'var(--color-text-muted)' }}>Loading...</p>}

        {data && entries.length === 0 && <p style={{ color: 'var(--color-text-muted)', marginTop: 12 }}>No bills or payments yet.</p>}

        {data && entries.length > 0 && (
          <div className="ledger-scroll">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Details</th>
                  <th className="num">Bill</th>
                  <th className="num">Paid</th>
                  <th className="num">Balance</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e, i) => (
                  <tr key={i}>
                    <td>{dateTime(e.date)}</td>
                    <td>
                      {e.type === 'Sale' ? `Bill #${e.ref}${e.mode ? ` · ${e.mode}` : ''}` : 'Payment received'}
                      {e.note && <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{e.note}</div>}
                    </td>
                    <td className="num">{e.type === 'Sale' ? money(e.billed) : '—'}</td>
                    <td className="num">{money(e.paid)}</td>
                    <td className={'num' + (e.balanceAfter > 0 ? ' amount-due' : '')}>{money(e.balanceAfter)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {mismatch && (
          <p className="form-hint" style={{ marginTop: 10, color: 'var(--color-accent)' }}>
            Note: the lines above add up to {money(lastBalance)}, but the saved balance is {money(data.runningBalance)}.
            This can happen with test data entered before the current version.
          </p>
        )}

        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}

/* ---------------- Page ---------------- */
export default function Customers() {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [search, setSearch] = useState('')
  const { isAdmin } = useAuth()
  const [filter, setFilter] = useState('all') // all | credit | owing
  const [modal, setModal] = useState(null)    // { kind: 'new'|'edit'|'payment'|'ledger', customer? }
  const [toRemove, setToRemove] = useState(null)
  const [toast, setToast] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    setLoading(true)
    const handle = setTimeout(() => {
      api.getCustomers(search.trim() || undefined)
        .then(list => { setCustomers(list.filter(c => c.id !== 1)); setLoadError(null) }) // hide the built-in Walk-in
        .catch(() => setLoadError('Could not load customers. Check that the backend is running.'))
        .finally(() => setLoading(false))
    }, 200)
    return () => clearTimeout(handle)
  }, [search, reloadKey])

  const visible = useMemo(() => customers.filter(c => {
    if (filter === 'credit') return c.isCreditCustomer
    if (filter === 'owing') return Number(c.runningBalance) > 0
    return true
  }), [customers, filter])

  const owing = customers.filter(c => Number(c.runningBalance) > 0)
  const totalOwed = owing.reduce((sum, c) => sum + Number(c.runningBalance), 0)

  function handleSaved(message) {
    setModal(null)
    setToast(message)
    setReloadKey(k => k + 1)
  }

  async function confirmRemove() {
    const c = toRemove
    setToRemove(null)
    try {
      await api.deleteCustomer(c.id)
      setToast(`${c.name} removed.`)
      setReloadKey(k => k + 1)
    } catch (err) {
      setToast(typeof err?.response?.data === 'string' ? err.response.data : 'Could not remove the customer.')
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Customers</h1>
        <button className="btn btn-primary" onClick={() => setModal({ kind: 'new' })}>+ Add customer</button>
      </div>

      <div className="stat-strip">
        <div className="card summary-card">
          <div className="summary-label">Total to collect</div>
          <div className="summary-value" style={{ color: 'var(--color-accent)' }}>{money(totalOwed)}</div>
        </div>
        <div className="card summary-card">
          <div className="summary-label">Customers who owe</div>
          <div className="summary-value">{owing.length}</div>
        </div>
      </div>

      <div className="page-toolbar">
        <input type="text" placeholder="Search by name or phone..." value={search} onChange={e => setSearch(e.target.value)} />
        <select value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="all">All customers</option>
          <option value="credit">Credit customers</option>
          <option value="owing">Owes money</option>
        </select>
      </div>

      {loadError && (
        <div className="card" style={{ borderColor: 'var(--color-danger)', background: '#FCF3F0', marginBottom: 16 }}>
          <strong style={{ color: 'var(--color-danger)' }}>{loadError}</strong>
        </div>
      )}

      <div className="card">
        {loading && customers.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)' }}>Loading...</p>
        ) : visible.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)' }}>
            {search || filter !== 'all' ? 'No customers match.' : "No customers yet. Walk-in sales don't need one — add a customer here only for credit or regular wholesale buyers."}
          </p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Type</th>
                <th className="num">Balance</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map(c => {
                const bal = Number(c.runningBalance)
                return (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.name}</strong>
                      {c.phone && <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{c.phone}</div>}
                    </td>
                    <td>
                      <span className="badge badge-neutral">{c.customerType === CustomerType.Wholesale ? 'Wholesale' : 'Retail'}</span>
                      {c.isCreditCustomer && <span className="badge badge-partial" style={{ marginLeft: 6 }}>Credit</span>}
                    </td>
                    <td className={'num' + (bal > 0 ? ' amount-due' : '')}>
                      {money(bal)}
                      {bal < 0 && <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>advance</div>}
                    </td>
                    <td>
                      <div className="row-actions">
                        {(c.isCreditCustomer || bal !== 0) && (
                          <button className="btn btn-primary" onClick={() => setModal({ kind: 'payment', customer: c })}>Payment</button>
                        )}
                        <button className="btn btn-secondary" onClick={() => setModal({ kind: 'ledger', customer: c })}>Statement</button>
                        {isAdmin && <button className="btn btn-secondary" onClick={() => setModal({ kind: 'edit', customer: c })}>Edit</button>}
                        {isAdmin && <button className="btn btn-danger" onClick={() => setToRemove(c)}>Remove</button>}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {modal?.kind === 'new' && <CustomerModal onClose={() => setModal(null)} onSaved={handleSaved} />}
      {modal?.kind === 'edit' && <CustomerModal customer={modal.customer} onClose={() => setModal(null)} onSaved={handleSaved} />}
      {modal?.kind === 'payment' && <PaymentModal customer={modal.customer} onClose={() => setModal(null)} onSaved={handleSaved} />}
      {modal?.kind === 'ledger' && <LedgerModal customer={modal.customer} onClose={() => setModal(null)} />}

      {toRemove && (
        <ConfirmDialog
          title="Remove customer?"
          message={`${toRemove.name} will be removed from the list. Their past bills stay in the sales history. (This is blocked while they still have a balance.)`}
          confirmLabel="Remove"
          danger
          onConfirm={confirmRemove}
          onCancel={() => setToRemove(null)}
        />
      )}

      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  )
}
