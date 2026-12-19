import { useRef } from 'react';
import { triggerButtonRipple } from '../hooks/ripple.js';
import { useDialogModal } from '../hooks/useDialogModal.js';

export default function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmDanger = false,
  restoreFocusSelector = '',
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  useDialogModal(dialogRef, isOpen, restoreFocusSelector);

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog confirm-dialog"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClose={onCancel}
    >
      <div className="dialog-surface">
        <div className="dialog-header">
          <h2 id="confirm-dialog-title">{title}</h2>
        </div>
        <div className="dialog-body">
          <p id="confirm-dialog-desc" className="confirm-dialog-message">
            {message}
          </p>
          <div className="button-row">
            <button
              type="button"
              className={`btn fx-ripple ${confirmDanger ? 'btn-danger' : 'btn-primary'}`}
              onClick={(e) => {
                triggerButtonRipple(e);
                onConfirm();
              }}
            >
              {confirmLabel}
            </button>
            <button
              type="button"
              className="btn btn-secondary fx-ripple"
              onClick={(e) => {
                triggerButtonRipple(e);
                onCancel();
              }}
            >
              {cancelLabel}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
