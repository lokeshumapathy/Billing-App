import { useEffect, useState } from 'react'
import api, { UnitType } from '../api/client'
import ConfirmDialog from '../components/ConfirmDialog'
import Toast from '../components/Toast'
import { useAuth } from '../auth/AuthContext'

function money(n) {
  return '₹' + Number(n ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Loose items are stored in grams but people think in kg — always show kg.
function stockText(p) {
  if (p.unitType === UnitType.Loose) return `${Number((p.stockQty / 1000).toFixed(3))} kg`
  return `${Number(p.stockQty)} ${p.unitLabel || 'pc'}`
}

const emptyForm = {
  name: '',
  unitType: UnitType.Packed,
  unitLabel: 'piece',
  wholesalePrice: '',
  retailPrice: '',
  stock: '',      // current stock, in the unit shown on screen (kg for loose, pieces for packed)
  addStock: '',   // newly received stock to add on top (edit mode only)
}

function formFromProduct(p) {
  const loose = p.unitType === UnitType.Loose
  return {
    name: p.name,
    unitType: p.unitType,
    unitLabel: loose ? 'kg' : (p.unitLabel || 'piece'),
    wholesalePrice: String(p.wholesalePrice),
    retailPrice: String(p.retailPrice),
    stock: String(loose ? Number((p.stockQty / 1000).toFixed(3)) : Number(p.stockQty)),
    addStock: '',
  }
}

function ProductModal({ product, onClose, onSaved }) {
  const isEdit = !!product
  const [form, setForm] = useState(isEdit ? formFromProduct(product) : emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [catalogue, setCatalogue] = useState([]) // whole catalogue, for the duplicate-name hint

  useEffect(() => {
    api.getProducts().then(setCatalogue).catch(() => {})
  }, [])

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape' && !saving) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, saving])

  const loose = form.unitType === UnitType.Loose
  const unitShort = loose ? 'kg' : (form.unitLabel || 'piece')
  const newStockInUnit = (Number(form.stock) || 0) + (Number(form.addStock) || 0)

  const trimmed = form.name.trim().toLowerCase()
  const duplicate = trimmed &&
    catalogue.some(n => n.id !== product?.id && n.name.trim().toLowerCase() === trimmed)

  function set(field, value) { setForm(f => ({ ...f, [field]: value })) }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)

    if (!form.name.trim()) return setError('Enter a product name.')
    const wholesale = Number(form.wholesalePrice)
    const retail = Number(form.retailPrice)
    if (form.wholesalePrice === '' || Number.isNaN(wholesale) || wholesale < 0) return setError('Enter a valid wholesale price.')
    if (form.retailPrice === '' || Number.isNaN(retail) || retail < 0) return setError('Enter a valid retail price.')
    if (form.stock !== '' && Number.isNaN(Number(form.stock))) return setError('Stock must be a number.')
    if (form.addStock !== '' && (Number.isNaN(Number(form.addStock)) || Number(form.addStock) < 0)) return setError('"Add received stock" must be zero or more.')

    const payload = {
      name: form.name.trim(),
      unitType: form.unitType,
      unitLabel: loose ? 'kg' : (form.unitLabel.trim() || 'piece'),
      wholesalePrice: wholesale,
      retailPrice: retail,
      // loose stock is kept in grams in the database
      stockQty: loose ? Math.round(newStockInUnit * 1000) : newStockInUnit,
    }

    setSaving(true)
    try {
      if (isEdit) await api.updateProduct(product.id, payload)
      else await api.createProduct(payload)
      onSaved(isEdit ? `${payload.name} updated.` : `${payload.name} added.`)
    } catch (err) {
      setError(typeof err?.response?.data === 'string' ? err.response.data : 'Could not save the product. Check that the backend is running.')
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay">
      <form className="modal" style={{ width: 480 }} onSubmit={handleSubmit}>
        <h2 style={{ marginBottom: 16 }}>{isEdit ? 'Edit product' : 'Add product'}</h2>

        <div className="form-grid">
          <div>
            <label className="field-label">Product name</label>
            <input type="text" value={form.name} onChange={e => set('name', e.target.value)} autoFocus />
            {duplicate && <div className="form-hint" style={{ color: 'var(--color-accent)' }}>A product with this name already exists. You can still save it.</div>}
          </div>

          <div>
            <label className="field-label">Sold as</label>
            <div className="price-toggle" style={{ display: 'inline-flex', opacity: isEdit ? 0.6 : 1 }}>
              <button type="button" disabled={isEdit}
                className={'toggle-btn' + (!loose ? ' active' : '')}
                onClick={() => setForm(f => ({ ...f, unitType: UnitType.Packed, unitLabel: 'piece' }))}>
                Packed (by piece)
              </button>
              <button type="button" disabled={isEdit}
                className={'toggle-btn' + (loose ? ' active' : '')}
                onClick={() => setForm(f => ({ ...f, unitType: UnitType.Loose, unitLabel: 'kg' }))}>
                Loose (by weight)
              </button>
            </div>
            {isEdit && <div className="form-hint">This can't be changed after the product is created, because past bills depend on it.</div>}
          </div>

          {!loose && (
            <div>
              <label className="field-label">Unit name</label>
              <input type="text" value={form.unitLabel} onChange={e => set('unitLabel', e.target.value)} placeholder="piece, packet, box..." />
            </div>
          )}

          <div className="form-row-2">
            <div>
              <label className="field-label">Wholesale price {loose ? '(per kg)' : `(per ${unitShort})`}</label>
              <input type="number" min="0" step="0.01" value={form.wholesalePrice} onChange={e => set('wholesalePrice', e.target.value)} />
            </div>
            <div>
              <label className="field-label">Retail price {loose ? '(per kg)' : `(per ${unitShort})`}</label>
              <input type="number" min="0" step="0.01" value={form.retailPrice} onChange={e => set('retailPrice', e.target.value)} />
            </div>
          </div>
          {form.retailPrice !== '' && Number(form.wholesalePrice) > Number(form.retailPrice) && (
            <div className="form-hint" style={{ color: 'var(--color-accent)', marginTop: -6 }}>Wholesale price is higher than retail price — is that intended?</div>
          )}

          <div className={isEdit ? 'form-row-2' : undefined}>
            <div>
              <label className="field-label">{isEdit ? `Current stock (${unitShort})` : `Opening stock (${unitShort})`}</label>
              <input type="number" step={loose ? '0.001' : '1'} value={form.stock} onChange={e => set('stock', e.target.value)} />
            </div>
            {isEdit && (
              <div>
                <label className="field-label">Add received stock ({unitShort})</label>
                <input type="number" min="0" step={loose ? '0.001' : '1'} value={form.addStock} onChange={e => set('addStock', e.target.value)} placeholder="optional" />
              </div>
            )}
          </div>
          {isEdit && (
            <div className="form-hint" style={{ marginTop: -6 }}>
              Stock after saving: <strong>{Number(newStockInUnit.toFixed(3))} {unitShort}</strong>.
              Use "Add received stock" for new deliveries; change "Current stock" only to correct a miscount.
            </div>
          )}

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

export default function Products() {
  const { isAdmin } = useAuth()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null)         // null | 'new' | product
  const [toRemove, setToRemove] = useState(null)
  const [toast, setToast] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    setLoading(true)
    const handle = setTimeout(() => {
      api.getProducts(search.trim() || undefined)
        .then(list => { setProducts(list); setLoadError(null) })
        .catch(() => setLoadError('Could not load products. Check that the backend is running.'))
        .finally(() => setLoading(false))
    }, 200)
    return () => clearTimeout(handle)
  }, [search, reloadKey])

  function handleSaved(message) {
    setModal(null)
    setToast(message)
    setReloadKey(k => k + 1)
  }

  async function confirmRemove() {
    const p = toRemove
    setToRemove(null)
    try {
      await api.deleteProduct(p.id)
      setToast(`${p.name} removed.`)
      setReloadKey(k => k + 1)
    } catch {
      setToast('Could not remove the product.')
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Products</h1>
        {isAdmin && <button className="btn btn-primary" onClick={() => setModal('new')}>+ Add product</button>}
      </div>

      <div className="page-toolbar">
        <input type="text" placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} />
        <span style={{ color: 'var(--color-text-muted)', fontSize: 13 }}>
          {!loading && `${products.length} product${products.length === 1 ? '' : 's'}`}
        </span>
      </div>

      {loadError && (
        <div className="card" style={{ borderColor: 'var(--color-danger)', background: '#FCF3F0', marginBottom: 16 }}>
          <strong style={{ color: 'var(--color-danger)' }}>{loadError}</strong>
        </div>
      )}

      <div className="card">
        {loading && products.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)' }}>Loading...</p>
        ) : products.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)' }}>
            {search ? 'No products match your search.'
              : isAdmin ? 'No products yet. Click "Add product" to create your first one.'
              : 'No products yet. Ask the admin to add them.'}
          </p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Sold as</th>
                <th className="num">Wholesale</th>
                <th className="num">Retail</th>
                <th className="num">Stock</th>
                {isAdmin && <th></th>}
              </tr>
            </thead>
            <tbody>
              {products.map(p => {
                const loose = p.unitType === UnitType.Loose
                const out = p.stockQty <= 0
                const per = loose ? 'kg' : (p.unitLabel || 'pc')
                return (
                  <tr key={p.id}>
                    <td><strong>{p.name}</strong></td>
                    <td><span className="badge badge-neutral">{loose ? 'Loose' : 'Packed'}</span></td>
                    <td className="num">{money(p.wholesalePrice)}<span style={{ color: 'var(--color-text-muted)', fontSize: 12 }}> /{per}</span></td>
                    <td className="num">{money(p.retailPrice)}<span style={{ color: 'var(--color-text-muted)', fontSize: 12 }}> /{per}</span></td>
                    <td className={'num' + (out ? ' amount-bad' : '')}>
                      {stockText(p)}{out && <div style={{ fontSize: 11 }}>{p.stockQty < 0 ? 'Oversold' : 'Out of stock'}</div>}
                    </td>
                    {isAdmin && (
                      <td>
                        <div className="row-actions">
                          <button className="btn btn-secondary" onClick={() => setModal(p)}>Edit</button>
                          <button className="btn btn-danger" onClick={() => setToRemove(p)}>Remove</button>
                        </div>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {modal && (
        <ProductModal
          product={modal === 'new' ? null : modal}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}

      {toRemove && (
        <ConfirmDialog
          title="Remove product?"
          message={`${toRemove.name} will no longer show up for billing. Bills you already made with it are not affected.`}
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
