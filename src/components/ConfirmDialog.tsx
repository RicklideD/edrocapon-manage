import { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import type { ConfirmDialogRequest } from './uiHelpers';

interface ConfirmDialogProps {
  request: ConfirmDialogRequest | null;
  onCancel: () => void;
}

export function ConfirmDialog({ request, onCancel }: ConfirmDialogProps) {
  useEffect(() => {
    if (!request) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [request, onCancel]);

  if (!request) {
    return null;
  }

  const isDanger = request.variant === 'danger';

  const handleConfirm = () => {
    request.onConfirm();
    onCancel();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
    >
      <div className="w-full max-w-lg rounded-2xl border-2 border-slate-300 bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start gap-4">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 ${
              isDanger
                ? 'border-red-300 bg-red-100 text-red-700'
                : 'border-emerald-300 bg-emerald-100 text-emerald-700'
            }`}
          >
            {isDanger ? (
              <AlertTriangle className="h-7 w-7 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-7 w-7 shrink-0" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h2
              id="confirm-dialog-title"
              className="text-xl font-extrabold text-slate-950"
            >
              {request.title}
            </h2>
            <p
              id="confirm-dialog-desc"
              className="mt-2 text-base leading-relaxed text-slate-700"
            >
              {request.description}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-5 py-3 text-base font-bold text-slate-900 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 sm:w-auto sm:text-lg"
          >
            <X className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Cancelar</span>
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            className={`inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-extrabold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 sm:w-auto sm:text-lg ${
              isDanger
                ? 'bg-red-600 hover:bg-red-700 focus-visible:ring-red-600'
                : 'bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-600'
            }`}
          >
            {isDanger ? (
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            )}
            <span>{request.confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
