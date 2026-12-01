export default function ConfirmDialog({ title, message, confirmLabel = 'Proceed', cancelLabel = 'Cancel', onConfirm, onCancel, danger }) {
  return (
    <div className="modal-overlay">
      <div className="modal" style={{ width: 380 }}>
        {title && <h2 style={{ marginBottom: 10 }}>{title}</h2>}
        <p style={{ fontSize: 14, color: 'var(--color-text)' }}>{message}</p>
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onCancel}>{cancelLabel}</button>
          <button className={danger ? 'btn btn-danger' : 'btn btn-primary'} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}
