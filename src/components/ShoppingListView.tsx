import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ShoppingBag,
  X,
} from 'lucide-react';
import { aggregateShoppingList } from '../domain/shoppingAggregator';
import { useOrderStore } from '../store/useOrderStore';
import { formatSoles } from './uiHelpers';

export function ShoppingListView() {
  const orders = useOrderStore((state) => state.orders);
  const markShoppingGroupOnTable = useOrderStore(
    (state) => state.markShoppingGroupOnTable,
  );
  const setActiveGlobalTab = useOrderStore((state) => state.setActiveGlobalTab);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const shoppingItems = aggregateShoppingList(orders);

  return (
    <section
      aria-label="Lista de compras a distribuidores y vecinos"
      className="space-y-5"
    >
      <div className="flex flex-col gap-3 rounded-2xl border-2 border-orange-300 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h2 className="text-2xl font-black text-slate-950">
            Lista de Compras (Vecinos y Distribuidores)
          </h2>
          <p className="mt-1 text-base font-medium text-slate-700">
            Productos agrupados que faltan conseguir para los clientes activos
            en mesa.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          <div className="w-full rounded-xl border-2 border-orange-300 bg-orange-50 px-4 py-2.5 text-center text-base font-black text-orange-950 tabular-nums sm:w-auto">
            {shoppingItems.length}{' '}
            {shoppingItems.length === 1
              ? 'producto distinto'
              : 'productos distintos'}
          </div>

          <button
            type="button"
            onClick={() => setActiveGlobalTab('MESA_CLIENTES')}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-slate-50 px-4 py-2.5 text-base font-extrabold text-slate-900 hover:bg-slate-200 sm:w-auto"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Volver a Mesa por Clientes</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-red-400 bg-red-50 px-4 py-3 text-base font-bold text-red-950"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-white px-3.5 py-2 text-base font-bold text-red-900"
          >
            <X className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Cerrar</span>
          </button>
        </div>
      )}

      {shoppingItems.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-6 text-center sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <ShoppingBag className="h-8 w-8 shrink-0" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-xl font-black text-slate-950">
            No hay compras pendientes
          </h3>
          <p className="mt-1 text-base font-medium text-slate-700">
            Todos los productos de los clientes activos ya están en mesa o
            embalados.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {shoppingItems.map((group) => {
            const targets = group.customerBreakdowns.map((b) => ({
              orderId: b.orderId,
              itemIds: b.itemIds,
            }));

            return (
              <article
                key={group.key}
                className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm sm:p-6"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="shrink-0 whitespace-nowrap rounded-xl bg-orange-600 px-3.5 py-1.5 text-lg font-black text-white tabular-nums sm:text-xl">
                        {group.totalQuantityToBuy} {group.unitShortLabel}
                      </span>
                      <h3 className="text-xl font-bold leading-snug text-slate-950">
                        {group.displayDescription}
                      </h3>
                    </div>

                    <p className="mt-2.5 text-base font-bold text-slate-700 tabular-nums">
                      Importe estimado en boletas:{' '}
                      <span className="text-slate-950">
                        {formatSoles(group.estimatedTotalCost)}
                      </span>
                    </p>

                    {/* etiquetas por cliente */}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {group.customerBreakdowns.map((breakdown) => (
                        <div
                          key={breakdown.orderId}
                          className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-xl border-2 border-slate-300 bg-slate-50 px-3 py-2 text-base font-extrabold text-slate-900 tabular-nums"
                        >
                          <span>{breakdown.formattedLabel}</span>
                          {group.customerBreakdowns.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const res = markShoppingGroupOnTable(
                                  [
                                    {
                                      orderId: breakdown.orderId,
                                      itemIds: breakdown.itemIds,
                                    },
                                  ],
                                  `${group.displayDescription} (${breakdown.customerName})`,
                                );
                                if (!res.ok) setErrorMsg(res.error);
                              }}
                              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-base font-bold text-slate-900 hover:bg-emerald-50 hover:text-emerald-900"
                            >
                              <Check
                                className="h-5 w-5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Solo {breakdown.customerName}</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const res = markShoppingGroupOnTable(
                          targets,
                          group.displayDescription,
                        );
                        if (!res.ok) setErrorMsg(res.error);
                      }}
                      className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-base font-black text-white shadow-sm transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 sm:text-lg lg:w-auto"
                    >
                      <CheckCircle2
                        className="h-6 w-6 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Conseguido: Enviar a Mesa</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
