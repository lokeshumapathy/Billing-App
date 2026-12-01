import { useEffect, useRef, useState } from 'react'
import api, { UnitType, CustomerType } from '../api/client'
import ReceiptPreview from '../components/ReceiptPreview'
import CheckoutModal from '../components/CheckoutModal'
import HoldBillModal from '../components/HoldBillModal'
import HeldBillsPanel from '../components/HeldBillsPanel'
import Toast from '../components/Toast'
import ConfirmDialog from '../components/ConfirmDialog'

function formatMoney(n) {
  return '₹' + Number(n ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function Billing() {
  const [priceType, setPriceType] = useState(CustomerType.Retail)

  // Customer selection
  const [customerQuery, setCustomerQuery] = useState('')
  const [customerResults, setCustomerResults] = useState([])
  const [selectedCustomer, setSelectedCustomer] = useState(null) // null = Walk-in
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false)

  // Product catalog (left column)
  const [productQuery, setProductQuery] = useState('')
  const [allProducts, setAllProducts] = useState([])
  const [loadingProducts, setLoadingProducts] = useState(true)
  const [activeIndex, setActiveIndex] = useState(-1) // keyboard-highlighted row
  const catalogListRef = useRef(null)
  const productSearchRef = useRef(null)

  // Cart: { product, quantity }
  const [cart, setCart] = useState([])

  const [toastMessage, setToastMessage] = useState(null)
  const [error, setError] = useState(null)
  const [pendingLowStock, setPendingLowStock] = useState(null) // { product, defaultQty, availableDisplay }

  // Modal flow state
  const [showCheckout, setShowCheckout] = useState(false)
  const [showHoldModal, setShowHoldModal] = useState(false)
  const [showHeldPanel, setShowHeldPanel] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [checkoutError, setCheckoutError] = useState(null)
  const [completedSale, setCompletedSale] = useState(null)

  // Load/filter product catalog
  useEffect(() => {
    setLoadingProducts(true)
    const handle = setTimeout(() => {
      api.getProducts(productQuery || undefined)
        .then(res => { setAllProducts(res); setActiveIndex(res.length > 0 ? 0 : -1) })
        .catch(() => setAllProducts([]))
        .finally(() => setLoadingProducts(false))
    }, 200)
    return () => clearTimeout(handle)
  }, [productQuery])

  // Live customer search
  useEffect(() => {
    const handle = setTimeout(() => {
      if (customerQuery.trim().length === 0) { setCustomerResults([]); return }
      api.getCustomers(customerQuery).then(res => setCustomerResults(res.filter(c => c.id !== 1))).catch(() => {})
    }, 200)
    return () => clearTimeout(handle)
  }, [customerQuery])

  const total = cart.reduce((sum, line) => sum + lineSubtotal(line, priceType), 0)
  const cartProductIds = new Set(cart.map(l => l.product.id))

  function lineSubtotal(line, pType) {
    const price = pType === CustomerType.Wholesale ? line.product.wholesalePrice : line.product.retailPrice
    if (line.product.unitType === UnitType.Loose) {
      return (price / 1000) * line.quantity
    }
    return price * line.quantity
  }

  function addToCart(product) {
    if (cartProductIds.has(product.id)) {
      setToastMessage(`${product.name} is already in the cart — adjust its quantity there.`)
      return
    }
    if (product.stockQty <= 0) {
      setToastMessage(`⚠ ${product.name} is out of stock (${product.unitType === UnitType.Loose ? (product.stockQty / 1000).toFixed(3) + ' kg' : product.stockQty + ' ' + (product.unitLabel || 'pc')}). Restock before selling more.`)
      return
    }
    const defaultQty = product.unitType === UnitType.Loose ? 250 : 1
    if (defaultQty > product.stockQty) {
      const availableDisplay = product.unitType === UnitType.Loose
        ? `${(product.stockQty / 1000).toFixed(3)} kg`
        : `${product.stockQty} ${product.unitLabel || 'pc'}`
      setPendingLowStock({ product, defaultQty, availableDisplay })
      return
    }
    setCart(prev => [...prev, { product, quantity: defaultQty }])
  }

  function confirmAddLowStock() {
    if (!pendingLowStock) return
    setCart(prev => [...prev, { product: pendingLowStock.product, quantity: pendingLowStock.defaultQty }])
    setPendingLowStock(null)
  }

  function cancelAddLowStock() {
    setPendingLowStock(null)
  }

  const [pendingQtyEdit, setPendingQtyEdit] = useState(null) // { productId, quantity, availableDisplay }

  function updateQuantity(productId, quantity) {
    const line = cart.find(l => l.product.id === productId)
    if (line && quantity > line.product.stockQty) {
      const availableDisplay = line.product.unitType === UnitType.Loose
        ? `${(line.product.stockQty / 1000).toFixed(3)} kg`
        : `${line.product.stockQty} ${line.product.unitLabel || 'pc'}`
      setPendingQtyEdit({ productId, quantity, availableDisplay, name: line.product.name })
      return
    }
    setCart(prev => prev.map(l => l.product.id === productId ? { ...l, quantity } : l))
  }

  function confirmQtyEdit() {
    if (!pendingQtyEdit) return
    setCart(prev => prev.map(l => l.product.id === pendingQtyEdit.productId ? { ...l, quantity: pendingQtyEdit.quantity } : l))
    setPendingQtyEdit(null)
  }

  function cancelQtyEdit() {
    setPendingQtyEdit(null)
  }

  function removeFromCart(productId) {
    setCart(prev => prev.filter(l => l.product.id !== productId))
  }

  function selectCustomer(customer) {
    setSelectedCustomer(customer)
    setCustomerQuery('')
    setCustomerResults([])
    setShowCustomerDropdown(false)
  }

  function resetSale() {
    setCart([])
    setSelectedCustomer(null)
    setError(null)
    setPriceType(CustomerType.Retail)
  }

  // --- Keyboard navigation for the product catalog ---
  function handleCatalogKeyDown(e) {
    if (allProducts.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex(i => Math.min(i + 1, allProducts.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex(i => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (activeIndex >= 0 && activeIndex < allProducts.length) {
        addToCart(allProducts[activeIndex])
      }
    }
  }

  // Keep the highlighted row scrolled into view
  useEffect(() => {
    if (!catalogListRef.current) return
    const el = catalogListRef.current.querySelector(`[data-idx="${activeIndex}"]`)
    if (el) el.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  // --- Checkout flow ---
  function openCheckout() {
    if (cart.length === 0) {
      setError('Add at least one item before checking out.')
      return
    }
    setError(null)
    setCheckoutError(null)
    setShowCheckout(true)
  }

  async function confirmCheckout({ amountPaid, paymentMode }) {
    setCheckoutError(null)
    setSubmitting(true)
    try {
      const payload = {
        customerId: selectedCustomer ? selectedCustomer.id : null,
        priceType,
        items: cart.map(l => ({ productId: l.product.id, quantity: l.quantity })),
        amountPaid,
        paymentMode,
      }
      const result = await api.createSale(payload)
      setShowCheckout(false)
      setCompletedSale({
        ...result,
        customerName: selectedCustomer ? selectedCustomer.name : 'Walk-in Customer',
        priceType,
        lines: cart.map(l => ({
          name: l.product.name,
          unitLabel: l.product.unitType === UnitType.Loose ? 'kg' : (l.product.unitLabel || 'pc'),
          quantity: l.quantity,
          unitType: l.product.unitType,
          subtotal: lineSubtotal(l, priceType),
        })),
      })
    } catch (err) {
      setCheckoutError(err?.response?.data ?? 'Could not complete the sale. Check that the backend is running.')
    } finally {
      setSubmitting(false)
    }
  }

  function afterReceiptClosed() {
    setCompletedSale(null)
    resetSale()
  }

  // --- Hold bill flow ---
  async function confirmHold(note) {
    setSubmitting(true)
    try {
      await api.holdBill({
        customerId: selectedCustomer ? selectedCustomer.id : null,
        priceType,
        items: cart.map(l => ({ productId: l.product.id, quantity: l.quantity })),
        note,
      })
      setShowHoldModal(false)
      resetSale()
    } catch {
      setError('Could not hold the bill. Check that the backend is running.')
      setShowHoldModal(false)
    } finally {
      setSubmitting(false)
    }
  }

  function handleResumeBill({ cartLines, priceType: resumedPriceType, customerId }) {
    setCart(cartLines)
    setPriceType(resumedPriceType)
    setShowHeldPanel(false)
    if (customerId && customerId !== 1) {
      api.getCustomer(customerId).then(setSelectedCustomer).catch(() => {})
    } else {
      setSelectedCustomer(null)
    }
  }

  return (
    <div className="billing-page">
      {/* HEADER TOOLBAR */}
      <div className="billing-toolbar">
        <div className="toolbar-customer">
          {selectedCustomer ? (
            <div className="selected-customer-chip">
              <div>
                <strong>{selectedCustomer.name}</strong>
                {selectedCustomer.isCreditCustomer && (
                  <span className="chip-balance"> · {formatMoney(selectedCustomer.runningBalance)} due</span>
                )}
              </div>
              <button className="chip-clear" onClick={() => setSelectedCustomer(null)}>×</button>
            </div>
          ) : (
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                placeholder="Walk-in Customer (search to select)"
                value={customerQuery}
                onChange={e => { setCustomerQuery(e.target.value); setShowCustomerDropdown(true) }}
                onFocus={() => setShowCustomerDropdown(true)}
                onBlur={() => setTimeout(() => setShowCustomerDropdown(false), 150)}
              />
              {showCustomerDropdown && customerResults.length > 0 && (
                <div className="dropdown">
                  {customerResults.map(c => (
                    <div key={c.id} className="dropdown-item" onMouseDown={() => selectCustomer(c)}>
                      <span>{c.name}</span>
                      <span className="dropdown-meta">{c.isCreditCustomer ? formatMoney(c.runningBalance) + ' due' : ''}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="price-toggle">
          <button
            className={'toggle-btn' + (priceType === CustomerType.Retail ? ' active' : '')}
            onClick={() => setPriceType(CustomerType.Retail)}
          >Retail</button>
          <button
            className={'toggle-btn' + (priceType === CustomerType.Wholesale ? ' active' : '')}
            onClick={() => setPriceType(CustomerType.Wholesale)}
          >Wholesale</button>
        </div>

        <div className="toolbar-total">
          <span className="toolbar-total-label">Total</span>
          <span className="toolbar-total-value">{formatMoney(total)}</span>
        </div>

        <div className="toolbar-actions">
          <button className="btn btn-secondary" onClick={() => setShowHeldPanel(true)}>Held Bills</button>
          <button className="btn btn-secondary" disabled={cart.length === 0} onClick={() => setShowHoldModal(true)}>Hold Bill</button>
          <button className="btn btn-primary" disabled={cart.length === 0} onClick={openCheckout}>Proceed to Checkout</button>
        </div>
      </div>

      {error && (
        <div className="toolbar-messages">
          <span className="error-note">{error}</span>
        </div>
      )}

      {/* MAIN: 2 columns — product catalog | cart */}
      <div className="billing-columns">
        <div className="card catalog-column">
          <label className="field-label">Products</label>
          <input
            ref={productSearchRef}
            type="text"
            placeholder="Search products... (↑↓ to navigate, Enter to add)"
            value={productQuery}
            onChange={e => setProductQuery(e.target.value)}
            onKeyDown={handleCatalogKeyDown}
            style={{ marginBottom: 12 }}
          />
          <div className="catalog-list" ref={catalogListRef}>
            {loadingProducts && <p style={{ color: 'var(--color-text-muted)' }}>Loading products...</p>}
            {!loadingProducts && allProducts.length === 0 && (
              <p style={{ color: 'var(--color-text-muted)' }}>No products found.</p>
            )}
            {allProducts.map((p, idx) => {
              const outOfStock = p.stockQty <= 0
              return (
              <div
                key={p.id}
                data-idx={idx}
                className={
                  'catalog-item' +
                  (cartProductIds.has(p.id) ? ' in-cart' : '') +
                  (idx === activeIndex ? ' keyboard-active' : '') +
                  (outOfStock ? ' out-of-stock' : '')
                }
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => addToCart(p)}
              >
                <div>
                  <div className="catalog-item-name">{p.name}</div>
                  <div className="catalog-item-stock">
                    {outOfStock
                      ? 'Out of stock'
                      : `Stock: ${p.unitType === UnitType.Loose ? `${(p.stockQty / 1000).toFixed(2)} kg` : `${p.stockQty} ${p.unitLabel || 'pc'}`}`}
                  </div>
                </div>
                <div className="catalog-item-price">
                  {formatMoney(priceType === CustomerType.Wholesale ? p.wholesalePrice : p.retailPrice)}
                  <span className="catalog-item-unit">{p.unitType === UnitType.Loose ? '/kg' : '/pc'}</span>
                </div>
              </div>
              )
            })}
          </div>
        </div>

        <div className="card cart-column">
          <label className="field-label">Cart</label>
          {cart.length === 0 ? (
            <p style={{ color: 'var(--color-text-muted)' }}>No items added yet. Click a product on the left, or use ↑↓ + Enter.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Qty</th>
                  <th>Subtotal</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {cart.map(line => (
                  <tr key={line.product.id}>
                    <td>{line.product.name}</td>
                    <td style={{ width: 130 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <input
                          type="number"
                          min="0"
                          step={line.product.unitType === UnitType.Loose ? 10 : 1}
                          value={line.quantity}
                          onChange={e => updateQuantity(line.product.id, Number(e.target.value))}
                          style={{ width: 70 }}
                        />
                        <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                          {line.product.unitType === UnitType.Loose ? 'g' : (line.product.unitLabel || 'pc')}
                        </span>
                      </div>
                    </td>
                    <td>{formatMoney(lineSubtotal(line, priceType))}</td>
                    <td>
                      <button className="btn-danger btn" style={{ padding: '4px 10px' }} onClick={() => removeFromCart(line.product.id)}>Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {showCheckout && (
        <CheckoutModal
          subtotal={total}
          itemCount={cart.length}
          customerName={selectedCustomer ? selectedCustomer.name : 'Walk-in Customer'}
          isCreditCustomer={!!selectedCustomer?.isCreditCustomer}
          onClose={() => setShowCheckout(false)}
          onConfirm={confirmCheckout}
          submitting={submitting}
          error={checkoutError}
        />
      )}

      {showHoldModal && (
        <HoldBillModal
          onClose={() => setShowHoldModal(false)}
          onConfirm={confirmHold}
          submitting={submitting}
        />
      )}

      {showHeldPanel && (
        <HeldBillsPanel
          onClose={() => setShowHeldPanel(false)}
          onResume={handleResumeBill}
        />
      )}

      {completedSale && (
        <ReceiptPreview sale={completedSale} onClose={afterReceiptClosed} />
      )}

      {pendingLowStock && (
        <ConfirmDialog
          title="Low stock"
          message={`Only ${pendingLowStock.availableDisplay} of ${pendingLowStock.product.name} in stock. Add it to the cart anyway?`}
          confirmLabel="Add anyway"
          onConfirm={confirmAddLowStock}
          onCancel={cancelAddLowStock}
        />
      )}

      {pendingQtyEdit && (
        <ConfirmDialog
          title="Low stock"
          message={`Only ${pendingQtyEdit.availableDisplay} of ${pendingQtyEdit.name} in stock. Set this quantity anyway?`}
          confirmLabel="Proceed"
          onConfirm={confirmQtyEdit}
          onCancel={cancelQtyEdit}
        />
      )}

      <Toast message={toastMessage} onDone={() => setToastMessage(null)} />
    </div>
  )
}
