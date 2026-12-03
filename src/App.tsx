import { useState } from 'react';
import { ClipboardList, PlusCircle } from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { CustomerTabsBar } from './components/CustomerTabsBar';
import { CustomerWorkspace } from './components/CustomerWorkspace';
import { NewOrderModal } from './components/NewOrderModal';
import { ShoppingListView } from './components/ShoppingListView';
import { TopHeader } from './components/TopHeader';
import { UndoToast } from './components/UndoToast';
import type { ConfirmDialogRequest } from './components/uiHelpers';
import { usePreventAccidentalClose } from './hooks/usePreventAccidentalClose';
import { useOrderStore } from './store/useOrderStore';

function App() {
  usePreventAccidentalClose();

  const orders = useOrderStore((state) => state.orders);
  const activeOrderId = useOrderStore((state) => state.activeOrderId);
  const activeGlobalTab = useOrderStore((state) => state.activeGlobalTab);

  const [isNewOrderOpen, setIsNewOrderOpen] = useState(false);
  const [confirmRequest, setConfirmRequest] =
    useState<ConfirmDialogRequest | null>(null);

  const activeOrders = Object.values(orders).filter(
    (order) => !order.isCompleted,
  );
  const selectedOrder =
    activeOrderId && orders[activeOrderId] && !orders[activeOrderId].isCompleted
      ? orders[activeOrderId]
      : activeOrders[0];

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-slate-100 pb-32 text-slate-950">
      <TopHeader
        onOpenNewOrder={() => setIsNewOrderOpen(true)}
        onRequestConfirm={setConfirmRequest}
      />

      {activeGlobalTab === 'MESA_CLIENTES' && (
        <CustomerTabsBar onOpenNewOrder={() => setIsNewOrderOpen(true)} />
      )}

      <main className="mx-auto w-full max-w-7xl px-3.5 py-5 sm:px-6 sm:py-6">
        {activeGlobalTab === 'LISTA_COMPRAS' ? (
          <ShoppingListView />
        ) : selectedOrder ? (
          <CustomerWorkspace
            key={selectedOrder.id}
            order={selectedOrder}
            onRequestConfirm={setConfirmRequest}
          />
        ) : (
          <section className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-6 text-center shadow-sm sm:p-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
              <ClipboardList className="h-9 w-9 shrink-0" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-2xl font-black text-slate-950">
              La mesa está libre
            </h2>
            <p className="mt-2 text-base font-medium text-slate-700">
              No hay pedidos activos en mesa. Crea un nuevo pedido o digitaliza
              una boleta para empezar.
            </p>
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => setIsNewOrderOpen(true)}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-lg font-extrabold text-white shadow-sm hover:bg-blue-800 sm:w-auto"
              >
                <PlusCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
                <span> Nuevo Pedido / Boleta</span>
              </button>
            </div>
          </section>
        )}
      </main>

      <NewOrderModal
        isOpen={isNewOrderOpen}
        onClose={() => setIsNewOrderOpen(false)}
      />

      <ConfirmDialog
        request={confirmRequest}
        onCancel={() => setConfirmRequest(null)}
      />

      <UndoToast />
    </div>
  );
}

export default App;
