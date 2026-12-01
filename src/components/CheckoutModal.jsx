import { useState } from 'react'
import { PaymentMode } from '../api/client'

function formatMoney(n) {
  return '₹' + Number(n ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const paymentModes = [
  { value: PaymentMode.Cash, label: 'Cash' },
  { value: PaymentMode.UPI, label: 'UPI' },
  { value: PaymentMode.Card, label: 'Card' },
  { value: PaymentMode.BankTransfer, label: 'Bank Transfer' },
]

export default function CheckoutModal({ subtotal, itemCount, customerName, isCreditCustomer, onClose, onConfirm, submitting, error }) {
  // Round-off is automatic: nearest whole rupee, decided the same way the backend will decide it.
  const finalAmount = Math.round(subtotal)
  const roundOff = Math.round((finalAmount - subtotal) * 100) / 100

  const [amountPaid, setAmountPaid] = useState('')
  const [paymentMode, setPaymentMode] = useState(PaymentMode.Cash)

  const isCash = paymentMode === PaymentMode.Cash
  // Non-cash modes are always exact — no change, no partial amounts
  const paidNum = isCash ? (amountPaid === '' ? finalAmount : Number(amountPaid)) : finalAmount
  const diff = finalAmount - paidNum // positive = due, negative = change

  function selectPaymentMode(mode) {
    setPaymentMode(mode)
    if (mode !== PaymentMode.Cash) setAmountPaid('') // reset; display will show the full amount regardless
  }

  function handleConfirm() {
    onConfirm({
      amountPaid: paidNum,
      paymentMode,
    })
  }

  return (
    <div className="modal-overlay">
      <div className="modal modal-wide">
        <h2 style={{ marginBottom: 4 }}>Checkout</h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: 13, marginBottom: 16 }}>
          {itemCount} item{itemCount !== 1 ? 's' : ''} · {customerName}
        </p>

        <div className="checkout-summary-row">
          <span>Item total</span>
          <span>{formatMoney(subtotal)}</span>
        </div>

        <div className="checkout-summary-row">
          <span>Round off</span>
          <span style={{ fontWeight: 600, color: roundOff !== 0 ? 'var(--color-accent)' : undefined }}>
            {roundOff > 0 ? '+' : ''}{formatMoney(roundOff)}
          </span>
        </div>

        <div className="checkout-summary-row total-final">
          <span>Total payable</span>
          <span>{formatMoney(finalAmount)}</span>
        </div>

        <label className="field-label" style={{ marginTop: 18 }}>Amount paid</label>
        <input
          type="number"
          min="0"
          placeholder={finalAmount.toFixed(2)}
          value={isCash ? amountPaid : finalAmount.toFixed(2)}
          onChange={e => setAmountPaid(e.target.value)}
          disabled={!isCash}
          autoFocus
        />
        {!isCash && (
          <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 4 }}>
            Amount is fixed at the full total for {paymentMode} — only Cash payments can be a different amount.
          </p>
        )}

        {diff > 0 && (
          <p className="due-note-checkout">
            Balance due: {formatMoney(diff)} {isCreditCustomer ? `— will be added to ${customerName}'s account` : '(select a credit customer to allow this)'}
          </p>
        )}
        {diff < 0 && (
          <p className="change-note">Change to return: {formatMoney(-diff)}</p>
        )}
        {diff === 0 && (amountPaid !== '' || !isCash) && (
          <p style={{ color: 'var(--color-text-muted)', fontSize: 13, marginTop: 10 }}>Fully paid.</p>
        )}

        <label className="field-label" style={{ marginTop: 18 }}>Payment mode</label>
        <div className="payment-mode-grid">
          {paymentModes.map(m => (
            <button
              key={m.value}
              className={'payment-mode-btn' + (paymentMode === m.value ? ' active' : '')}
              onClick={() => selectPaymentMode(m.value)}
            >
              {m.label}
            </button>
          ))}
        </div>

        {error && <p style={{ color: 'var(--color-danger)', fontSize: 13, marginTop: 14 }}>{typeof error === 'string' ? error : JSON.stringify(error)}</p>}

        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose} disabled={submitting}>Back</button>
          <button className="btn btn-primary" onClick={handleConfirm} disabled={submitting || (diff > 0 && !isCreditCustomer)}>
            {submitting ? 'Processing...' : 'Confirm Sale'}
          </button>
        </div>
      </div>
    </div>
  )
}
