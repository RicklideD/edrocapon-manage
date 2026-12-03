import { RotateCcw, X } from 'lucide-react';
import { HUMAN_STATUS_ACTION_LABELS } from '../domain/orderStateMachine';
import type { ItemStatus } from '../domain/types';
import { useOrderStore } from '../store/useOrderStore';

const STATUS_ENTRIES = Object.entries(HUMAN_STATUS_ACTION_LABELS) as Array<
  [ItemStatus, string]
>;

function formatUndoLabel(rawLabel: string): string {
  let formatted = rawLabel;
  for (const [statusCode, humanText] of STATUS_ENTRIES) {
    const arrowRegex = new RegExp(`\\s*(?:->|→)\\s*${statusCode}\\b`, 'g');
    if (arrowRegex.test(formatted)) {
      formatted = formatted.replace(arrowRegex, `: ${humanText}`);
      continue;
    }
    const tokenRegex = new RegExp(`\\b${statusCode}\\b`, 'g');
    if (tokenRegex.test(formatted)) {
      formatted = formatted.replace(tokenRegex, humanText);
    }
  }
  return formatted;
}

export function UndoToast() {
  const lastActionSnapshot = useOrderStore((state) => state.lastActionSnapshot);
  const undoLastAction = useOrderStore((state) => state.undoLastAction);
  const clearActionSnapshot = useOrderStore(
    (state) => state.clearActionSnapshot,
  );

  if (!lastActionSnapshot) {
    return null;
  }

  return (
    <div
      className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col gap-3 rounded-2xl border-2 border-slate-700 bg-slate-900 p-3.5 text-white shadow-2xl sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-300 sm:text-base">
            Última acción realizada
          </p>
          <p className="line-clamp-2 text-base font-bold text-white sm:text-lg">
            {formatUndoLabel(lastActionSnapshot.label)}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => undoLastAction()}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 sm:flex-none"
          >
            <RotateCcw className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>DESHACER</span>
          </button>

          <button
            type="button"
            onClick={clearActionSnapshot}
            className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2.5 text-base font-semibold text-slate-200 transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Ocultar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
