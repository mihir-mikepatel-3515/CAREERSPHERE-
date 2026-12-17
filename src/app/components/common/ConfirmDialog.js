"use client";

import Button from "./Button";

export default function ConfirmDialog({
  open = false,
  title = "Are you sure?",
  message = "This action cannot be undone.",
  confirmText = "Confirm",
  cancelText = "Cancel",
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onCancel?.()}>
      <section role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title" className="cs-themed-dialog w-full max-w-md rounded-2xl p-6 shadow-2xl">
        <h2 id="confirm-dialog-title" className="text-lg font-bold text-slate-900">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">{message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" onClick={onCancel}>{cancelText}</Button>
          <Button variant={danger ? "danger" : "primary"} loading={loading} onClick={onConfirm}>{confirmText}</Button>
        </div>
      </section>
    </div>
  );
}
