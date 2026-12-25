'use client';

import { useEffect, useId, useRef } from 'react';

// The admin's one dialog: a bottom sheet on phones, a small centred dialog on bigger screens.
// It sits inside the form it confirms, so its main button simply submits that form.
// Escape, the backdrop and "Not now" all close it without doing anything.
export default function ConfirmSheet({
  open,
  onClose,
  title,
  detail,
  confirmLabel,
  tone = 'primary',
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  detail?: string;
  confirmLabel: string;
  tone?: 'primary' | 'danger';
  onConfirm?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className="sheet-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        // A tap on the dimmed backdrop (the dialog itself, outside its content) closes it.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sheet-dialog-body">
        <p id={titleId} className="sheet-dialog-title">
          {title}
        </p>
        {detail && <p className="sheet-dialog-detail">{detail}</p>}
        <div className="sheet-dialog-actions">
          <button className="btn btn-outline" type="button" onClick={onClose}>
            Not now
          </button>
          <button className={`btn ${tone === 'danger' ? 'btn-danger' : ''}`} type="submit" onClick={onConfirm} autoFocus>
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
