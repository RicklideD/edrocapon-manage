import { PlusCircle, ShoppingCart, User } from 'lucide-react';
import { getOrderSummary } from '../domain/orderStateMachine';
import { useOrderStore } from '../store/useOrderStore';
import { formatOrderShortDateTime, getOrderTrafficLight } from './uiHelpers';

interface CustomerTabsBarProps {
  onOpenNewOrder: () => void;
}

export function CustomerTabsBar({ onOpenNewOrder }: CustomerTabsBarProps) {
  const orders = useOrderStore((state) => state.orders);
  const activeOrderId = useOrderStore((state) => state.activeOrderId);
  const setActiveOrder = useOrderStore((state) => state.setActiveOrder);

  const activeOrders = Object.values(orders).filter(
    (order) => !order.isCompleted,
  );

  if (activeOrders.length === 0) {
    return null;
  }

  const effectiveActiveId =
    activeOrderId && activeOrders.some((o) => o.id === activeOrderId)
      ? activeOrderId
      : activeOrders[0].id;

  return (
    <section
      aria-label="Sectores de clientes en mesa"
      className="border-b-2 border-slate-300 bg-slate-200/70"
    >
      <div className="mx-auto max-w-7xl px-3 py-3 sm:px-6">
        <div
          role="tablist"
          aria-label="Clientes activos en mesa"
          className="flex items-stretch gap-3 overflow-x-auto scroll-smooth px-1 pb-2 pt-0.5 [scrollbar-width:thin]"
        >
          {activeOrders.map((order) => {
            const isSelected = order.id === effectiveActiveId;
            const traffic = getOrderTrafficLight(order);
            const summary = getOrderSummary(order);
            const boxedCount = summary.countsByStatus.BOXED;
            const toPurchaseCount = summary.countsByStatus.TO_PURCHASE;
            const shortDate = formatOrderShortDateTime(order.createdAt);

            return (
              <button
                key={order.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveOrder(order.id)}
                className={`flex min-h-[64px] shrink-0 items-center gap-3 rounded-xl border-2 px-4 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                  isSelected
                    ? 'border-slate-900 bg-white text-slate-950 shadow-sm ring-2 ring-slate-900/15'
                    : 'border-slate-300 bg-white/85 text-slate-800 hover:border-slate-400 hover:bg-white'
                }`}
              >
                <span
                  className={`h-4 w-4 shrink-0 rounded-full ring-2 ring-white ${traffic.dotClass}`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <User
                      className="h-5 w-5 shrink-0 text-slate-700"
                      aria-hidden="true"
                    />
                    <span className="text-lg font-bold text-slate-950">
                      {order.customerName}
                    </span>
                    <span
                      className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-base font-bold leading-none ${traffic.badgeClass}`}
                    >
                      {traffic.tabLabel}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2.5 whitespace-nowrap text-base font-bold tabular-nums">
                    <span className="text-slate-700">
                      {boxedCount}/{summary.totalItems} en caja
                    </span>
                    {shortDate && (
                      <span className="text-slate-600">{shortDate}</span>
                    )}
                    {toPurchaseCount > 0 && (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-orange-100 px-2 py-0.5 text-orange-950">
                        <ShoppingCart
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{toPurchaseCount}</span>
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpenNewOrder}
            className="inline-flex min-h-[64px] shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-400 bg-white/90 px-4 py-2.5 text-base font-extrabold text-slate-900 transition-colors hover:border-blue-600 hover:bg-blue-50 hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            <PlusCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Agregar Cliente</span>
          </button>
        </div>
      </div>
    </section>
  );
}
