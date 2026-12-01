import { useRef } from 'react'
import { UnitType, CustomerType } from '../api/client'

function formatMoney(n) {
  return '₹' + Number(n ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function ReceiptPreview({ sale, onClose }) {
  const receiptRef = useRef(null)

  function handlePrint() {
    const printContents = receiptRef.current.innerHTML
    const printWindow = window.open('', '_blank', 'width=350,height=650')
    printWindow.document.write(`
      <html>
        <head>
          <title>Receipt</title>
          <style>
            body { font-family: 'Courier New', monospace; font-size: 12px; width: 280px; margin: 0 auto; padding: 10px; }
            .center { text-align: center; }
            .line { border-top: 1px dashed #000; margin: 6px 0; }
            table { width: 100%; border-collapse: collapse; }
            td { padding: 2px 0; font-size: 12px; }
            .right { text-align: right; }
            .total-row td { font-weight: bold; border-top: 1px dashed #000; padding-top: 6px; }
          </style>
        </head>
        <body>${printContents}</body>
      </html>
    `)
    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
    printWindow.close()
  }

  return (
    <div className="modal-overlay">
      <div className="modal">
        <h2 style={{ marginBottom: 16 }}>Receipt Preview</h2>

        <div className="receipt-preview-box" ref={receiptRef}>
          <div className="center">
            <strong>YOUR GROCERY SHOP</strong><br />
            {new Date(sale.saleDate).toLocaleString('en-IN')}
          </div>
          <div className="line" />
          <div>Bill #{sale.id}</div>
          <div>Customer: {sale.customerName}</div>
          <div>Price type: {sale.priceType === CustomerType.Wholesale ? 'Wholesale' : 'Retail'}</div>
          <div>Payment: {sale.paymentMode}</div>
          <div className="line" />
          <table>
            <tbody>
              {sale.lines.map((l, i) => (
                <tr key={i}>
                  <td>{l.name}<br />
                    <span style={{ fontSize: 11, color: '#555' }}>
                      {l.unitType === UnitType.Loose ? `${l.quantity} g` : `${l.quantity} ${l.unitLabel}`}
                    </span>
                  </td>
                  <td className="right">{formatMoney(l.subtotal)}</td>
                </tr>
              ))}
              {sale.roundOffAdjustment !== 0 && (
                <tr>
                  <td>Round off</td>
                  <td className="right">{sale.roundOffAdjustment > 0 ? '+' : ''}{formatMoney(sale.roundOffAdjustment)}</td>
                </tr>
              )}
              <tr className="total-row">
                <td>TOTAL</td>
                <td className="right">{formatMoney(sale.finalAmount)}</td>
              </tr>
              <tr>
                <td>Paid</td>
                <td className="right">{formatMoney(sale.amountPaid)}</td>
              </tr>
              {sale.amountDue > 0 && (
                <tr>
                  <td>Balance due</td>
                  <td className="right">{formatMoney(sale.amountDue)}</td>
                </tr>
              )}
              {sale.changeReturned > 0 && (
                <tr>
                  <td>Change returned</td>
                  <td className="right">{formatMoney(sale.changeReturned)}</td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="line" />
          <div className="center">Thank you, visit again!</div>
        </div>

        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>Skip printing</button>
          <button className="btn btn-primary" onClick={handlePrint}>Print receipt</button>
        </div>
      </div>
    </div>
  )
}
