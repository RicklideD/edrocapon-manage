import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CalendarClock,
  Check,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  FileText,
  Minus,
  Package,
  PackageCheck,
  PackagePlus,
  PartyPopper,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { getOrderSummary } from '../domain/orderStateMachine';
import { formatUnitShort } from '../domain/shoppingAggregator';
import type { CustomerOrder, ItemStatus, UnitType } from '../domain/types';
import { useOrderStore } from '../store/useOrderStore';
import { generateOrderPdf } from '../utils/generateOrderPdf';
import {
  PRIMARY_UNIT_OPTIONS,
  STATUS_META,
  formatOrderDateTime,
  formatSoles,
  getOrderTrafficLight,
} from './uiHelpers';
import type { ConfirmDialogRequest } from './uiHelpers';

interface CustomerWorkspaceProps {
  order: CustomerOrder;
  onRequestConfirm: (req: ConfirmDialogRequest) => void;
}

const PROGRESS_ORDER: readonly ItemStatus[] = [
  'PENDING',
  'TO_PURCHASE',
  'ON_TABLE',
  'VERIFIED',
  'BOXED',
];

export function CustomerWorkspace({
  order,
  onRequestConfirm,
}: CustomerWorkspaceProps) {
  const deleteOrder = useOrderStore((state) => state.deleteOrder);
  const addItemToOrder = useOrderStore((state) => state.addItemToOrder);
  const deleteItemFromOrder = useOrderStore(
    (state) => state.deleteItemFromOrder,
  );
  const transitionItemStatus = useOrderStore(
    (state) => state.transitionItemStatus,
  );
  const updateActualQtyOnTable = useOrderStore(
    (state) => state.updateActualQtyOnTable,
  );
  const addBoxToOrder = useOrderStore((state) => state.addBoxToOrder);
  const assignItemToBox = useOrderStore((state) => state.assignItemToBox);
  const markOrderCompleted = useOrderStore((state) => state.markOrderCompleted);
  const updateAdvancePayment = useOrderStore(
    (state) => state.updateAdvancePayment,
  );

  // estado local para edición de abono ("A cuenta")
  const [isEditingAdvance, setIsEditingAdvance] = useState(false);
  const [advanceDraft, setAdvanceDraft] = useState('');

  // estado local para modo repaso (Paso 3)
  const [isAuditMode, setIsAuditMode] = useState(true);
  const auditSectionRef = useRef<HTMLElement | null>(null);

  // estado local para fila rápida y Agregar producto a esta boleta"
  const [quickQty, setQuickQty] = useState('1');
  const [quickUnit, setQuickUnit] = useState<UnitType>('UND');
  const [quickDesc, setQuickDesc] = useState('');
  const [quickPrice, setQuickPrice] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);

  // feedback de error temporal para acciones 
  const [actionError, setActionError] = useState<string | null>(null);

  const traffic = getOrderTrafficLight(order);
  const summary = getOrderSummary(order);
  const formattedCreatedAt = formatOrderDateTime(order.createdAt);

  const itemsOnTable = order.items.filter((i) => i.status === 'ON_TABLE');
  const itemsVerified = order.items.filter((i) => i.status === 'VERIFIED');
  const itemsBoxed = order.items.filter((i) => i.status === 'BOXED');
  const showPackingSection =
    itemsVerified.length > 0 || itemsBoxed.length > 0;

  const boxNumbers = Array.from(
    { length: order.totalBoxes },
    (_, idx) => idx + 1,
  );

  const handleStartEditAdvance = () => {
    setAdvanceDraft(order.advancePayment.toFixed(2));
    setIsEditingAdvance(true);
  };

  const handleSaveAdvance = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = Number(advanceDraft);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setActionError('Ingresa un monto válido mayor o igual a 0.');
      return;
    }
    const res = updateAdvancePayment(order.id, parsed);
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    setActionError(null);
    setIsEditingAdvance(false);
  };

  const handleDeleteOrderClick = () => {
    onRequestConfirm({
      title: `¿Eliminar pedido de ${order.customerName}?`,
      description: `Se eliminarán los ${order.items.length} productos de esta boleta (${formatSoles(summary.totalAmount)}). Podrás recuperarlo con DESHACER si fue un error.`,
      confirmLabel: 'Sí, eliminar pedido',
      variant: 'danger',
      onConfirm: () => deleteOrder(order.id),
    });
  };

  const handleDeleteItemClick = (itemId: string, description: string) => {
    onRequestConfirm({
      title: '¿Eliminar producto de la boleta?',
      description: `Se quitará "${description}" del pedido de ${order.customerName}.`,
      confirmLabel: 'Sí, eliminar producto',
      variant: 'danger',
      onConfirm: () => {
        const res = deleteItemFromOrder(order.id, itemId);
        if (!res.ok) setActionError(res.error);
      },
    });
  };

  const handleQuickAddSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const qty = Number(quickQty);
    const price = Number(quickPrice || '0');
    const cleanDesc = quickDesc.trim();

    if (!Number.isFinite(qty) || qty <= 0) {
      setQuickError('La cantidad debe ser mayor a 0.');
      return;
    }
    if (!cleanDesc) {
      setQuickError('Escribe la descripción del producto.');
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setQuickError('El importe en S/ no puede ser negativo.');
      return;
    }

    const res = addItemToOrder(order.id, {
      expectedQty: qty,
      unit: quickUnit,
      description: cleanDesc,
      totalPrice: price,
      status: 'PENDING',
    });

    if (!res.ok) {
      setQuickError(res.error);
      return;
    }

    setQuickError(null);
    setQuickQty('1');
    setQuickDesc('');
    setQuickPrice('');
  };

  const handleOpenAudit = () => {
    setIsAuditMode(true);
    setTimeout(() => {
      auditSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 50);
  };

  const handleDownloadPdf = () => {
    generateOrderPdf(order, { issuedAt: new Date().toISOString() });
  };

  const handleCompleteOrderClick = () => {
    const balanceNote =
      summary.pendingBalance > 0
        ? ` Saldo pendiente por cobrar: ${formatSoles(summary.pendingBalance)}.`
        : ' El pedido está pagado por completo.';

    onRequestConfirm({
      title: `¿Cerrar y entregar pedido de ${order.customerName}?`,
      description: `Todos los ${summary.totalItems} productos están embalados en ${order.totalBoxes} ${order.totalBoxes === 1 ? 'caja' : 'cajas'}.${balanceNote} Se descargará automáticamente la Boleta/Proforma PDF.`,
      confirmLabel: 'Sí, cerrar y descargar PDF',
      variant: 'success',
      onConfirm: () => {
        const orderSnapshot = structuredClone(order);
        const res = markOrderCompleted(order.id);
        if (!res.ok) {
          setActionError(res.error);
          return;
        }
        generateOrderPdf(orderSnapshot, { issuedAt: new Date().toISOString() });
      },
    });
  };

  return (
    <div className="space-y-6">
      {actionError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-red-400 bg-red-50 px-4 py-3 text-base font-bold text-red-950"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{actionError}</span>
          </span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-white px-3.5 py-2 text-base font-bold text-red-900 hover:bg-red-100"
          >
            <X className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Cerrar</span>
          </button>
        </div>
      )}

      {/* encabezado cliente */}
      <section
        aria-label={`Pedido del cliente ${order.customerName}`}
        className={`overflow-hidden rounded-2xl border-2 border-slate-300 bg-white shadow-sm ${traffic.borderTopClass}`}
      >
        <div className="border-b-2 border-slate-200 bg-slate-50 p-4 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`h-5 w-5 shrink-0 rounded-full ${traffic.dotClass}`}
                  aria-hidden="true"
                />
                <h2 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
                  {order.customerName}
                </h2>
                <span
                  className={`inline-flex items-center rounded-lg border px-3 py-1 text-base font-extrabold ${traffic.badgeClass}`}
                >
                  {traffic.headerLabel}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-base font-bold text-slate-800">
                <span className="inline-flex items-center gap-2 tabular-nums">
                  <CalendarClock
                    className="h-5 w-5 shrink-0 text-slate-600"
                    aria-hidden="true"
                  />
                  <span>Fecha: {formattedCreatedAt}</span>
                </span>
                {order.proformaNumber && (
                  <span className="inline-flex items-center gap-2 tabular-nums">
                    <FileText
                      className="h-5 w-5 shrink-0 text-slate-600"
                      aria-hidden="true"
                    />
                    <span>Proforma: {order.proformaNumber}</span>
                  </span>
                )}
                {order.customerPhone && (
                  <span className="inline-flex items-center gap-2 tabular-nums">
                    <Phone
                      className="h-5 w-5 shrink-0 text-slate-600"
                      aria-hidden="true"
                    />
                    <span>Tel: {order.customerPhone}</span>
                  </span>
                )}
                <span className="tabular-nums text-slate-700">
                  {summary.totalItems}{' '}
                  {summary.totalItems === 1 ? 'producto' : 'productos'} en boleta
                </span>
              </div>
            </div>

            {/* Acciones de cabecera: PDF (si listo) y Eliminar pedido */}
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              {summary.isAllBoxed && (
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-emerald-600 bg-emerald-50 px-4 py-2.5 text-base font-extrabold text-emerald-950 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 sm:w-auto"
                >
                  <FileDown className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Descargar Boleta PDF</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDeleteOrderClick}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-red-300 bg-white px-4 py-2.5 text-base font-extrabold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 sm:w-auto"
              >
                <Trash2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Eliminar Pedido</span>
              </button>
            </div>
          </div>
        </div>

        {/* resumen económico y barra de progreso */}
        <div className="grid grid-cols-1 gap-4 p-4 sm:p-6 lg:grid-cols-12 lg:items-center">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-7">
            {/* Total */}
            <div className="rounded-xl border-2 border-slate-200 bg-slate-50 p-3.5">
              <p className="text-base font-extrabold text-slate-700">
                Total Boleta
              </p>
              <p className="mt-1 text-2xl font-black text-slate-950 tabular-nums">
                {formatSoles(summary.totalAmount)}
              </p>
            </div>

            {/* a cuenta */}
            <div className="rounded-xl border-2 border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-base font-extrabold text-slate-700">
                  A Cuenta (Abonado)
                </p>
              </div>
              {isEditingAdvance ? (
                <form
                  onSubmit={handleSaveAdvance}
                  className="mt-2 flex flex-wrap items-center gap-2"
                >
                  <input
                    type="number"
                    step="0.10"
                    min="0"
                    value={advanceDraft}
                    onChange={(e) => setAdvanceDraft(e.target.value)}
                    aria-label="Monto a cuenta en soles"
                    className="min-h-[48px] w-full rounded-lg border-2 border-blue-600 bg-white px-3 text-xl font-extrabold text-slate-950 tabular-nums focus:outline-none sm:w-32"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-base font-extrabold text-white hover:bg-emerald-700 sm:flex-none"
                  >
                    <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Guardar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingAdvance(false)}
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base font-bold text-slate-700 hover:bg-slate-100 sm:flex-none"
                  >
                    <X className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Cancelar</span>
                  </button>
                </form>
              ) : (
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-2xl font-black text-emerald-800 tabular-nums">
                    {formatSoles(summary.advancePayment)}
                  </p>
                  <button
                    type="button"
                    onClick={handleStartEditAdvance}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-3.5 py-2 text-base font-bold text-slate-900 hover:bg-slate-100"
                  >
                    <Pencil className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Editar abono</span>
                  </button>
                </div>
              )}
            </div>

            {/* saldo pendiente */}
            <div
              className={`rounded-xl border-2 p-3.5 ${
                summary.pendingBalance > 0
                  ? 'border-amber-300 bg-amber-50'
                  : 'border-emerald-300 bg-emerald-50'
              }`}
            >
              <p className="text-base font-extrabold text-slate-700">
                Saldo Pendiente
              </p>
              <p
                className={`mt-1 text-2xl font-black tabular-nums ${
                  summary.pendingBalance > 0
                    ? 'text-amber-950'
                    : 'text-emerald-900'
                }`}
              >
                {formatSoles(summary.pendingBalance)}
              </p>
            </div>
          </div>

          {/* barra de progreso */}
          <div className="lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-base font-extrabold text-slate-800">
              <span>Progreso en Mesa</span>
              <span className="tabular-nums">
                {summary.countsByStatus.VERIFIED + summary.countsByStatus.BOXED}{' '}
                / {summary.totalItems} listos
              </span>
            </div>

            <div
              className="mt-2 flex h-4 w-full overflow-hidden rounded-full border border-slate-300 bg-slate-200"
              role="img"
              aria-label="Barra de progreso de estados del pedido"
            >
              {summary.totalItems > 0 &&
                PROGRESS_ORDER.map((status) => {
                  const count = summary.countsByStatus[status];
                  if (count === 0) return null;
                  const pct = (count / summary.totalItems) * 100;
                  return (
                    <div
                      key={status}
                      style={{ width: `${pct}%` }}
                      className={STATUS_META[status].barColorClass}
                      title={`${STATUS_META[status].shortLabel}: ${count}`}
                    />
                  );
                })}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {PROGRESS_ORDER.map((status) => {
                const count = summary.countsByStatus[status];
                const meta = STATUS_META[status];
                return (
                  <span
                    key={status}
                    className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-base font-bold tabular-nums ${meta.badgeClass}`}
                  >
                    <span
                      className={`h-3 w-3 shrink-0 rounded-full ${meta.barColorClass}`}
                      aria-hidden="true"
                    />
                    <span>
                      {meta.shortLabel}: {count}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* paso 1 Y 2: recolección y control */}
      <section
        aria-label="Paso 1 y 2: Recolección y Control de Mesa"
        className="overflow-hidden rounded-2xl border-2 border-slate-300 bg-white shadow-sm"
      >
        <div className="border-b-2 border-slate-200 bg-slate-50 px-4 py-3.5 sm:px-6">
          <h3 className="text-xl font-extrabold text-slate-950">
            Paso 1 y 2: Recolección y Control de Mesa
          </h3>
          <p className="mt-1 text-base font-medium text-slate-700">
            Marca cada producto según llegue a la mesa o si falta pedirlo a
            vecinos/distribuidores.
          </p>
        </div>

        {/*vista en celulares*/}
        <div className="divide-y-2 divide-slate-200 md:hidden">
          {order.items.length === 0 ? (
            <div className="px-4 py-8 text-center text-base font-bold text-slate-600">
              Esta boleta aún no tiene productos. Agrega uno en la fila de abajo.
            </div>
          ) : (
            order.items.map((item) => {
              const statusMeta = STATUS_META[item.status];
              const unitShort = formatUnitShort(item.unit);

              return (
                <article key={item.id} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-1 text-lg font-black text-slate-950 tabular-nums">
                      {item.expectedQty} {unitShort}
                    </span>
                    <span className="text-lg font-extrabold text-slate-950 tabular-nums">
                      {formatSoles(item.totalPrice)}
                    </span>
                  </div>

                  <p className="text-lg font-bold leading-snug text-slate-950 sm:text-xl">
                    {item.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-lg border px-3 py-1.5 text-base font-extrabold ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                    {item.status === 'TO_PURCHASE' && (
                      <span className="text-base font-bold text-orange-800">
                        Esperando distribuidor/vecino
                      </span>
                    )}
                    {item.status === 'BOXED' &&
                      item.assignedBoxNumber !== undefined && (
                        <span className="text-base font-bold text-indigo-900 tabular-nums">
                          Caja #{item.assignedBoxNumber}
                        </span>
                      )}
                  </div>

                  <div className="flex flex-col gap-2.5 pt-1">
                    {item.status === 'PENDING' && (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => {
                            const res = transitionItemStatus(
                              order.id,
                              item.id,
                              'ON_TABLE',
                            );
                            if (!res.ok) setActionError(res.error);
                          }}
                          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-base font-extrabold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2
                            className="h-5 w-5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>En Mesa</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const res = transitionItemStatus(
                              order.id,
                              item.id,
                              'TO_PURCHASE',
                            );
                            if (!res.ok) setActionError(res.error);
                          }}
                          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-orange-500 bg-orange-50 px-4 py-2.5 text-base font-extrabold text-orange-950 hover:bg-orange-100"
                        >
                          <ShoppingCart
                            className="h-5 w-5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Falta Pedir</span>
                        </button>
                      </div>
                    )}

                    {item.status === 'TO_PURCHASE' && (
                      <button
                        type="button"
                        onClick={() => {
                          const res = transitionItemStatus(
                            order.id,
                            item.id,
                            'ON_TABLE',
                          );
                          if (!res.ok) setActionError(res.error);
                        }}
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-base font-extrabold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2
                          className="h-5 w-5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Ya llegó a Mesa</span>
                      </button>
                    )}

                    {item.status === 'ON_TABLE' && (
                      <button
                        type="button"
                        onClick={handleOpenAudit}
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-sky-600 bg-sky-50 px-4 py-2.5 text-base font-extrabold text-sky-950 hover:bg-sky-100"
                      >
                        <ClipboardCheck
                          className="h-5 w-5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Verificar en Repaso</span>
                      </button>
                    )}

                    {item.status === 'VERIFIED' && (
                      <span className="inline-flex items-center gap-2 text-base font-extrabold text-emerald-800">
                        <CheckCheck
                          className="h-5 w-5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Listo para embalar (Paso 4)</span>
                      </span>
                    )}

                    {item.status === 'BOXED' && (
                      <span className="inline-flex items-center gap-2 text-base font-extrabold text-indigo-900 tabular-nums">
                        <PackageCheck
                          className="h-5 w-5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Embalado en Caja #{item.assignedBoxNumber}</span>
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteItemClick(item.id, item.description)
                      }
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base font-bold text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-800"
                    >
                      <Trash2
                        className="h-5 w-5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Quitar producto</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* vista mediana*/}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b-2 border-slate-300 bg-slate-100 text-sm font-extrabold uppercase tracking-wider text-slate-700 lg:text-base">
                <th className="px-4 py-3 sm:px-5">Cant. y Unidad</th>
                <th className="px-4 py-3 sm:px-5">Descripción del Producto</th>
                <th className="px-4 py-3 text-right sm:px-5">Importe (S/)</th>
                <th className="px-4 py-3 sm:px-5">Estado Actual</th>
                <th className="px-4 py-3 sm:px-5">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-slate-200 text-lg">
              {order.items.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-base font-bold text-slate-600"
                  >
                    Esta boleta aún no tiene productos. Agrega uno en la fila de
                    abajo.
                  </td>
                </tr>
              ) : (
                order.items.map((item) => {
                  const statusMeta = STATUS_META[item.status];
                  const unitShort = formatUnitShort(item.unit);

                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-50"
                    >
                      <td className="whitespace-nowrap px-4 py-4 text-lg font-black text-slate-950 tabular-nums sm:px-5 xl:text-xl">
                        {item.expectedQty} {unitShort}
                      </td>

                      <td className="min-w-[220px] px-4 py-4 sm:px-5">
                        <p className="text-lg font-bold text-slate-950 xl:text-xl">
                          {item.description}
                        </p>
                        <div className="mt-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteItemClick(item.id, item.description)
                            }
                            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-base font-bold text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-800"
                          >
                            <Trash2
                              className="h-5 w-5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Quitar producto</span>
                          </button>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-4 text-right text-lg font-extrabold text-slate-950 tabular-nums sm:px-5">
                        {formatSoles(item.totalPrice)}
                      </td>

                      <td className="px-4 py-4 sm:px-5">
                        <span
                          className={`inline-flex items-center rounded-lg border px-3 py-1.5 text-base font-extrabold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                        {item.status === 'TO_PURCHASE' && (
                          <p className="mt-1.5 text-base font-bold text-orange-800">
                            Esperando distribuidor/vecino
                          </p>
                        )}
                        {item.status === 'BOXED' &&
                          item.assignedBoxNumber !== undefined && (
                            <p className="mt-1.5 text-base font-bold text-indigo-900 tabular-nums">
                              Caja #{item.assignedBoxNumber}
                            </p>
                          )}
                      </td>

                      <td className="px-4 py-4 sm:px-5">
                        {item.status === 'PENDING' && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const res = transitionItemStatus(
                                  order.id,
                                  item.id,
                                  'ON_TABLE',
                                );
                                if (!res.ok) setActionError(res.error);
                              }}
                              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-base font-extrabold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2
                                className="h-5 w-5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>En Mesa</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const res = transitionItemStatus(
                                  order.id,
                                  item.id,
                                  'TO_PURCHASE',
                                );
                                if (!res.ok) setActionError(res.error);
                              }}
                              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-orange-500 bg-orange-50 px-4 py-2 text-base font-extrabold text-orange-950 hover:bg-orange-100"
                            >
                              <ShoppingCart
                                className="h-5 w-5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Falta Pedir</span>
                            </button>
                          </div>
                        )}

                        {item.status === 'TO_PURCHASE' && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = transitionItemStatus(
                                order.id,
                                item.id,
                                'ON_TABLE',
                              );
                              if (!res.ok) setActionError(res.error);
                            }}
                            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-base font-extrabold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2
                              className="h-5 w-5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Ya llegó a Mesa</span>
                          </button>
                        )}

                        {item.status === 'ON_TABLE' && (
                          <button
                            type="button"
                            onClick={handleOpenAudit}
                            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-sky-600 bg-sky-50 px-4 py-2 text-base font-extrabold text-sky-950 hover:bg-sky-100"
                          >
                            <ClipboardCheck
                              className="h-5 w-5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Verificar en Repaso</span>
                          </button>
                        )}

                        {item.status === 'VERIFIED' && (
                          <span className="inline-flex items-center gap-2 text-base font-extrabold text-emerald-800">
                            <CheckCheck
                              className="h-5 w-5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Listo para embalar (Paso 4)</span>
                          </span>
                        )}

                        {item.status === 'BOXED' && (
                          <span className="inline-flex items-center gap-2 text-base font-extrabold text-indigo-900 tabular-nums">
                            <PackageCheck
                              className="h-5 w-5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              Embalado en Caja #{item.assignedBoxNumber}
                            </span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* fila final de la tabla y Agregar producto a esta boleta */}
        <form
          onSubmit={handleQuickAddSubmit}
          className="border-t-2 border-slate-300 bg-slate-100 p-4 sm:p-5"
        >
          <p className="text-base font-extrabold text-slate-900">
            Agregar producto rápido a esta boleta
          </p>

          {quickError && (
            <p className="mt-2 text-base font-bold text-red-700">
              {quickError}
            </p>
          )}

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-2">
              <label
                htmlFor="quick-qty"
                className="mb-1.5 block text-base font-bold text-slate-800"
              >
                Cantidad
              </label>
              <input
                id="quick-qty"
                type="number"
                step="0.5"
                min="0.5"
                value={quickQty}
                onChange={(e) => setQuickQty(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-lg font-bold text-slate-950 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="quick-unit"
                className="mb-1.5 block text-base font-bold text-slate-800"
              >
                Unidad
              </label>
              <select
                id="quick-unit"
                value={quickUnit}
                onChange={(e) => setQuickUnit(e.target.value as UnitType)}
                className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white px-2.5 text-base font-bold text-slate-950 focus:border-blue-600 focus:outline-none"
              >
                {PRIMARY_UNIT_OPTIONS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="quick-desc"
                className="mb-1.5 block text-base font-bold text-slate-800"
              >
                Descripción del producto
              </label>
              <input
                id="quick-desc"
                type="text"
                placeholder="Ej. Papel Higiénico Elite x 24"
                value={quickDesc}
                onChange={(e) => setQuickDesc(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-base font-semibold text-slate-950 focus:border-blue-600 focus:outline-none sm:text-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="quick-price"
                className="mb-1.5 block text-base font-bold text-slate-800"
              >
                Importe (S/)
              </label>
              <input
                id="quick-price"
                type="number"
                step="0.10"
                min="0"
                placeholder="0.00"
                value={quickPrice}
                onChange={(e) => setQuickPrice(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-lg font-bold text-slate-950 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex items-end sm:col-span-2">
              <button
                type="submit"
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-base font-extrabold text-white transition-colors hover:bg-slate-800"
              >
                <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Agregar más productos a esta boleta</span>
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* paso 3: repaso y auditoría en mesa */}
      <section
        ref={auditSectionRef}
        aria-label="Paso 3: Repaso y Auditoría en Mesa"
        className={`rounded-2xl border-2 p-3.5 sm:p-5 ${
          isAuditMode
            ? 'border-sky-600 bg-sky-50'
            : 'border-slate-300 bg-white'
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-xl font-extrabold text-slate-950">
              Paso 3: Repaso y Auditoría en Mesa (Filtro Anti-Errores)
            </h3>
            <p className="mt-1 text-base font-medium text-slate-700">
              Cuenta físicamente cada producto en la mesa antes de confirmarlo
              para embalar.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsAuditMode((prev) => !prev)}
            aria-pressed={isAuditMode}
            className={`inline-flex min-h-[50px] w-full shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 sm:w-auto ${
              isAuditMode
                ? 'border-2 border-slate-800 bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-sky-700 text-white hover:bg-sky-800'
            }`}
          >
            <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {isAuditMode
                ? `Ocultar Repaso de Mesa (${itemsOnTable.length} en mesa)`
                : `Mostrar Repaso de Mesa (Verificar Cantidades: ${itemsOnTable.length})`}
            </span>
          </button>
        </div>

        {isAuditMode && (
          <div className="mt-5 space-y-3.5 border-t-2 border-sky-200 pt-4">
            {itemsOnTable.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-sky-300 bg-white p-5 text-center text-base font-bold text-slate-700">
                No hay productos en estado &ldquo;En Mesa&rdquo; por verificar
                en este momento. Marca productos como &ldquo;En Mesa&rdquo; en
                el Paso 1 y 2 (arriba) para verificarlos aquí.
              </div>
            ) : (
              itemsOnTable.map((item) => {
                const diff = item.expectedQty - item.actualQtyOnTable;
                const isExactMatch = item.actualQtyOnTable === item.expectedQty;
                const unitShort = formatUnitShort(item.unit);

                return (
                  <div
                    key={item.id}
                    className={`w-full max-w-full box-border overflow-hidden rounded-xl border-2 bg-white p-3.5 shadow-sm sm:p-4 ${
                      isExactMatch ? 'border-emerald-400' : 'border-amber-400'
                    }`}
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="shrink-0 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1 text-base font-extrabold text-white tabular-nums">
                            Boleta: {item.expectedQty} {unitShort}
                          </span>
                          <span className="text-lg font-bold leading-snug text-slate-950 sm:text-xl">
                            {item.description}
                          </span>
                        </div>

                        {!isExactMatch && (
                          <div
                            role="alert"
                            className="mt-2.5 flex items-center gap-2 rounded-lg border-2 border-red-300 bg-red-50 px-3 py-2 text-base font-extrabold text-red-900"
                          >
                            <AlertTriangle
                              className="h-5 w-5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              {diff > 0
                                ? `Faltan ${diff} ${unitShort} respecto a la boleta`
                                : `Sobran ${Math.abs(diff)} ${unitShort} respecto a la boleta`}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex w-full max-w-full min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center lg:w-auto">
                        {/* contador */}
                        <div className="box-border grid w-full max-w-full grid-cols-[1fr_auto_1fr] items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-slate-50 p-1.5 sm:inline-grid sm:w-auto">
                          <button
                            type="button"
                            onClick={() =>
                              updateActualQtyOnTable(
                                order.id,
                                item.id,
                                Math.max(0, item.actualQtyOnTable - 1),
                              )
                            }
                            className="inline-flex min-h-[48px] min-w-0 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-base font-extrabold text-slate-900 hover:bg-slate-200 active:bg-slate-300 sm:px-3.5"
                          >
                            <Minus
                              className="h-5 w-5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Menos</span>
                          </button>

                          <span
                            className="px-3 text-center text-2xl font-extrabold text-slate-950 tabular-nums"
                            aria-label="Cantidad física en mesa"
                          >
                            {item.actualQtyOnTable}
                          </span>

                          <button
                            type="button"
                            onClick={() =>
                              updateActualQtyOnTable(
                                order.id,
                                item.id,
                                item.actualQtyOnTable + 1,
                              )
                            }
                            className="inline-flex min-h-[48px] min-w-0 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-base font-extrabold text-slate-900 hover:bg-slate-200 active:bg-slate-300 sm:px-3.5"
                          >
                            <Plus
                              className="h-5 w-5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Más</span>
                          </button>
                        </div>

                        {/* botón para devolver a la sección de Paso 1 y 2 */}
                        <button
                          type="button"
                          title="Devolver a estado Pendiente en Recolección"
                          onClick={() => {
                            const res = transitionItemStatus(
                              order.id,
                              item.id,
                              'PENDING',
                            );
                            if (!res.ok) setActionError(res.error);
                          }}
                          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-base font-extrabold text-slate-800 transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-amber-950 sm:w-auto"
                        >
                          <RotateCcw
                            className="h-5 w-5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Devolver a Recolección</span>
                        </button>

                        {/* botón Confirmar producto */}
                        <button
                          type="button"
                          disabled={!isExactMatch}
                          onClick={() => {
                            const res = transitionItemStatus(
                              order.id,
                              item.id,
                              'VERIFIED',
                            );
                            if (!res.ok) setActionError(res.error);
                          }}
                          className={`inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-extrabold transition-colors sm:w-auto sm:text-lg ${
                            isExactMatch
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'cursor-not-allowed border-2 border-slate-300 bg-slate-200 text-slate-500'
                          }`}
                        >
                          <CheckCheck
                            className="h-5 w-5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Confirmar Producto OK</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>

      {/* paso 4: embalaje y cajas */}
      <section
        aria-label="Paso 4: Embalaje y Cajas"
        className="rounded-2xl border-2 border-indigo-300 bg-white p-4 shadow-sm sm:p-6"
      >
        <div className="flex flex-col gap-3 border-b-2 border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-xl font-extrabold text-slate-950">
              Paso 4: Embalaje y Cajas de {order.customerName}
            </h3>
            <p className="mt-1 text-base font-medium text-slate-700">
              Asigna cada producto verificado a su caja correspondiente.
            </p>
          </div>

          {showPackingSection && (
            <button
              type="button"
              onClick={() => {
                const res = addBoxToOrder(order.id);
                if (!res.ok) setActionError(res.error);
              }}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-indigo-600 bg-indigo-50 px-4 py-2.5 text-base font-extrabold text-indigo-950 hover:bg-indigo-100 sm:w-auto"
            >
              <PackagePlus className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>+ Agregar otra Caja</span>
            </button>
          )}
        </div>

        {!showPackingSection ? (
          <div className="mt-4 rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-6 text-center text-base font-bold text-slate-700">
            Primero verifica los productos en el Paso 3 (arriba) para
            habilitar su embalaje en cajas.
          </div>
        ) : (
          <>
            {/* productos listos para insertar a caja*/}
            {itemsVerified.length > 0 && (
              <div className="mt-5 space-y-3">
                <h4 className="text-base font-extrabold text-emerald-950">
                  Productos Verificados pendientes de meter a caja (
                  {itemsVerified.length})
                </h4>

                {itemsVerified.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 rounded-xl border-2 border-emerald-300 bg-emerald-50/70 p-4 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div>
                      <span className="text-lg font-black text-slate-950 tabular-nums sm:text-xl">
                        {item.expectedQty} {formatUnitShort(item.unit)}
                      </span>{' '}
                      <span className="text-lg font-bold text-slate-950 sm:text-xl">
                        — {item.description}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {boxNumbers.map((boxNum) => (
                        <button
                          key={boxNum}
                          type="button"
                          onClick={() => {
                            const res = assignItemToBox(
                              order.id,
                              item.id,
                              boxNum,
                            );
                            if (!res.ok) setActionError(res.error);
                          }}
                          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-2.5 text-base font-extrabold text-white hover:bg-indigo-800 sm:flex-none"
                        >
                          <Package
                            className="h-5 w-5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Meter a Caja {boxNum}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* vista de cajas creadas*/}
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {boxNumbers.map((boxNum) => {
                const itemsInBox = itemsBoxed.filter(
                  (i) => i.assignedBoxNumber === boxNum,
                );
                return (
                  <div
                    key={boxNum}
                    className="rounded-xl border-2 border-slate-300 bg-slate-50 p-4"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-300 pb-2.5">
                      <span className="inline-flex items-center gap-2 text-lg font-black text-slate-950">
                        <Box
                          className="h-5 w-5 shrink-0 text-indigo-700"
                          aria-hidden="true"
                        />
                        <span>Caja {boxNum}</span>
                      </span>
                      <span className="shrink-0 whitespace-nowrap rounded-lg bg-indigo-100 px-3 py-1 text-base font-extrabold text-indigo-950 tabular-nums">
                        {itemsInBox.length}{' '}
                        {itemsInBox.length === 1 ? 'ítem' : 'ítems'}
                      </span>
                    </div>

                    {itemsInBox.length === 0 ? (
                      <p className="mt-3 text-base font-medium text-slate-600">
                        Caja vacía por ahora.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2.5">
                        {itemsInBox.map((item) => (
                          <li
                            key={item.id}
                            className="rounded-lg border border-slate-300 bg-white p-3"
                          >
                            <p className="text-lg font-bold text-slate-950">
                              <span className="tabular-nums">
                                {item.expectedQty} {formatUnitShort(item.unit)}
                              </span>{' '}
                              — {item.description}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                const res = transitionItemStatus(
                                  order.id,
                                  item.id,
                                  'VERIFIED',
                                );
                                if (!res.ok) setActionError(res.error);
                              }}
                              className="mt-2.5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-slate-50 px-3.5 py-2 text-base font-bold text-slate-900 hover:bg-slate-200 sm:w-auto"
                            >
                              <RotateCcw
                                className="h-5 w-5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Sacar de Caja {boxNum}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>

            {/* botón final verde */}
            {summary.isAllBoxed && (
              <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-5 lg:flex-row lg:items-center">
                <div>
                  <h4 className="text-xl font-black text-emerald-950">
                    Pedido completo y embalado al 100%
                  </h4>
                  <p className="mt-1 text-base font-bold text-emerald-900">
                    Todos los artículos están dentro de sus cajas. Puedes
                    descargar la boleta o cerrar y entregar el pedido.
                  </p>
                </div>

                <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="inline-flex min-h-[56px] w-full shrink-0 items-center justify-center gap-2.5 rounded-xl border-2 border-emerald-700 bg-white px-5 py-3.5 text-base font-black text-emerald-900 shadow-sm transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 sm:w-auto sm:text-lg"
                  >
                    <FileDown className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Descargar Boleta PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCompleteOrderClick}
                    className="inline-flex min-h-[56px] w-full shrink-0 items-center justify-center gap-2.5 rounded-xl bg-emerald-600 px-6 py-3.5 text-lg font-black text-white shadow-md transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 sm:w-auto"
                  >
                    <PartyPopper
                      className="h-6 w-6 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Cerrar y Entregar Pedido</span>
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
