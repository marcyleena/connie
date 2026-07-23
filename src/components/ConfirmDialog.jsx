/**
 * Accessible confirmation dialog for destructive actions.
 * @param {{ title: string, message: string, confirmLabel?: string, cancelLabel?: string, danger?: boolean, onConfirm: () => void, onCancel: () => void }} props
 */
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  onConfirm,
  onCancel,
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      style={{
        position: 'fixed', inset: 0, background: 'rgba(28,58,58,0.45)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 500, padding: 24,
      }}
      onClick={e => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div style={{
        background: '#fff', borderRadius: 16, padding: 28,
        maxWidth: 380, width: '100%',
        boxShadow: '0 8px 40px rgba(0,0,0,0.15)',
      }}>
        <h3 id="confirm-title" style={{ margin: '0 0 10px', fontSize: 17, fontWeight: 700, color: '#1C3A3A' }}>
          {title}
        </h3>
        <p id="confirm-message" style={{ margin: '0 0 24px', fontSize: 14, color: '#5C8080', lineHeight: 1.6 }}>
          {message}
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button
            onClick={onCancel}
            style={{
              padding: '11px 20px', background: 'transparent',
              border: '1px solid #EEF6F6', borderRadius: 10,
              fontSize: 14, color: '#5C8080', cursor: 'pointer',
              minHeight: 44, fontFamily: 'Inter, sans-serif',
            }}
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            autoFocus
            style={{
              padding: '11px 20px', minHeight: 44,
              background: danger ? '#E07B54' : '#3DBDB8',
              color: '#fff', border: 'none', borderRadius: 10,
              fontSize: 14, fontWeight: 600, cursor: 'pointer',
              fontFamily: 'Inter, sans-serif',
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
