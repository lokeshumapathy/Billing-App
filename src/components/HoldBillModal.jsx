import { useState } from 'react'

export default function HoldBillModal({ onClose, onConfirm, submitting }) {
  const [note, setNote] = useState('')

  return (
    <div className="modal-overlay">
      <div className="modal">
        <h2 style={{ marginBottom: 12 }}>Hold this bill?</h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: 14, marginBottom: 14 }}>
          The cart will be parked so you can serve another customer. Stock isn't affected until you resume and complete it.
        </p>
        <label className="field-label">Note (optional)</label>
        <input
          type="text"
          placeholder="e.g. Ramesh, forgot wallet"
          value={note}
          onChange={e => setNote(e.target.value)}
          autoFocus
        />
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose} disabled={submitting}>Cancel</button>
          <button className="btn btn-primary" onClick={() => onConfirm(note)} disabled={submitting}>
            {submitting ? 'Holding...' : 'Hold Bill'}
          </button>
        </div>
      </div>
    </div>
  )
}
