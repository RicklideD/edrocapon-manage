import { useEffect, useState } from 'react';
import { CalendarClock, Plus, Save, Trash2, X } from 'lucide-react';
import { roundCurrency } from '../domain/orderStateMachine';
import type { UnitType } from '../domain/types';
import { useOrderStore } from '../store/useOrderStore';
import {
  PRIMARY_UNIT_OPTIONS,
  formatOrderDateTime,
  formatSoles,
} from './uiHelpers';

interface NewOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface DraftRow {
  rowKey: string;
  expectedQty: string;
  unit: UnitType;
  description: string;
  totalPrice: string;
}

function createEmptyRow(index: number): DraftRow {
  return {
    rowKey: `row-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    expectedQty: '1',
    unit: 'CJA',
    description: '',
    totalPrice: '',
  };
}

function NewOrderModalContent({ onClose }: { onClose: () => void }) {
  const addOrder = useOrderStore((state) => state.addOrder);
  const setActiveGlobalTab = useOrderStore((state) => state.setActiveGlobalTab);

  const [openedAt] = useState(() => new Date().toISOString());
  const [customerName, setCustomerName] = useState('');
  const [proformaNumber, setProformaNumber] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [advancePayment, setAdvancePayment] = useState('0');
  const [rows, setRows] = useState<DraftRow[]>([createEmptyRow(1)]);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const estimatedTotal = roundCurrency(
    rows.reduce((acc, row) => {
      const price = Number(row.totalPrice);
      return acc + (Number.isFinite(price) && price >= 0 ? price : 0);
    }, 0),
  );
  const parsedAdvance = Number(advancePayment);
  const safeAdvance =
    Number.isFinite(parsedAdvance) && parsedAdvance >= 0
      ? roundCurrency(parsedAdvance)
      : 0;
  const estimatedBalance = roundCurrency(estimatedTotal - safeAdvance);

  const handleRowChange = <K extends keyof DraftRow>(
    rowKey: string,
    field: K,
    value: DraftRow[K],
  ) => {
    setRows((prev) =>
      prev.map((row) =>
        row.rowKey === rowKey ? { ...row, [field]: value } : row,
      ),
    );
  };

  const handleAddRow = () => {
    setRows((prev) => [...prev, createEmptyRow(prev.length + 1)]);
  };

  const handleRemoveRow = (rowKey: string) => {
    setRows((prev) =>
      prev.length > 1 ? prev.filter((r) => r.rowKey !== rowKey) : prev,
    );
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    const cleanName = customerName.trim();
    if (!cleanName) {
      setFormError('Ingresa el nombre del cliente.');
      return;
    }

    if (!Number.isFinite(parsedAdvance) || parsedAdvance < 0) {
      setFormError('El monto "A cuenta" debe ser mayor o igual a 0.');
      return;
    }

    const parsedItems = [];
    for (let idx = 0; idx < rows.length; idx += 1) {
      const row = rows[idx];
      const desc = row.description.trim();
      const qty = Number(row.expectedQty);
      const price = Number(row.totalPrice || '0');

      if (!desc) {
        setFormError(
          `Falta la descripción del producto en la fila #${idx + 1}.`,
        );
        return;
      }
      if (!Number.isFinite(qty) || qty <= 0) {
        setFormError(
          `La cantidad en la fila #${idx + 1} debe ser mayor a 0.`,
        );
        return;
      }
      if (!Number.isFinite(price) || price < 0) {
        setFormError(
          `El importe S/ en la fila #${idx + 1} no puede ser negativo.`,
        );
        return;
      }

      parsedItems.push({
        expectedQty: qty,
        unit: row.unit,
        description: desc,
        totalPrice: price,
        status: 'PENDING' as const,
      });
    }

    addOrder({
      customerName: cleanName,
      proformaNumber: proformaNumber.trim() || undefined,
      customerPhone: customerPhone.trim() || undefined,
      advancePayment: safeAdvance,
      totalBoxes: 1,
      createdAt: new Date().toISOString(),
      items: parsedItems,
    });

    setActiveGlobalTab('MESA_CLIENTES');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/75 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-order-modal-title"
    >
      <div className="my-auto max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b-2 border-slate-200 pb-4">
          <div>
            <h2
              id="new-order-modal-title"
              className="text-2xl font-black text-slate-950"
            >
              Nuevo Pedido / Digitalizar Boleta
            </h2>
            <p className="mt-1 text-base font-medium text-slate-700">
              Registra al cliente y los productos de su boleta. La fecha y hora
              se asignan automáticamente.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-slate-300 bg-slate-50 px-3.5 py-2 text-base font-bold text-slate-800 hover:bg-slate-200"
          >
            <X className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Cerrar</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-6">
          {formError && (
            <div
              role="alert"
              className="rounded-xl border-2 border-red-400 bg-red-50 px-4 py-3 text-base font-bold text-red-950"
            >
              {formError}
            </div>
          )}

          {/* datos de cliente */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="new-order-name"
                className="mb-1.5 block text-base font-extrabold text-slate-900"
              >
                Nombre del Cliente *
              </label>
              <input
                id="new-order-name"
                type="text"
                required
                placeholder="Ej. Señora María / Bodega Sol"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 text-lg font-bold text-slate-950 focus:border-blue-600 focus:outline-none"
                autoFocus
              />
            </div>

            <div>
              <label
                htmlFor="new-order-proforma"
                className="mb-1.5 block text-base font-extrabold text-slate-900"
              >
                N° Proforma (opcional)
              </label>
              <input
                id="new-order-proforma"
                type="text"
                placeholder="Ej. 001-004590"
                value={proformaNumber}
                onChange={(e) => setProformaNumber(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 text-base font-semibold text-slate-950 tabular-nums focus:border-blue-600 focus:outline-none sm:text-lg"
              />
            </div>

            <div>
              <label
                htmlFor="new-order-phone"
                className="mb-1.5 block text-base font-extrabold text-slate-900"
              >
                Teléfono (opcional)
              </label>
              <input
                id="new-order-phone"
                type="tel"
                placeholder="Ej. 999 888 777"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 text-base font-semibold text-slate-950 tabular-nums focus:border-blue-600 focus:outline-none sm:text-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-order-advance"
                className="mb-1.5 block text-base font-extrabold text-slate-900"
              >
                Monto &ldquo;A cuenta&rdquo; (S/)
              </label>
              <input
                id="new-order-advance"
                type="number"
                step="0.10"
                min="0"
                value={advancePayment}
                onChange={(e) => setAdvancePayment(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white px-3.5 text-lg font-black text-slate-950 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex flex-col justify-end">
              <div className="flex min-h-[48px] items-center gap-2.5 rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base font-bold text-slate-700">
                <CalendarClock
                  className="h-5 w-5 shrink-0 text-slate-600"
                  aria-hidden="true"
                />
                <span className="tabular-nums">
                  Fecha automática de registro: {formatOrderDateTime(openedAt)}
                </span>
              </div>
            </div>
          </div>

          {/* tabla de productos */}
          <div className="rounded-2xl border-2 border-slate-300 bg-slate-50 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h3 className="text-lg font-black text-slate-950">
                Productos de la Boleta ({rows.length})
              </h3>
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-base font-extrabold text-white hover:bg-slate-800"
              >
                <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Agregar fila</span>
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {rows.map((row, idx) => (
                <div
                  key={row.rowKey}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-slate-300 bg-white p-3.5 sm:grid-cols-12"
                >
                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`row-qty-${row.rowKey}`}
                      className="mb-1.5 block text-base font-bold text-slate-800"
                    >
                      Cant. #{idx + 1}
                    </label>
                    <input
                      id={`row-qty-${row.rowKey}`}
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={row.expectedQty}
                      onChange={(e) =>
                        handleRowChange(
                          row.rowKey,
                          'expectedQty',
                          e.target.value,
                        )
                      }
                      className="min-h-[48px] w-full rounded-lg border-2 border-slate-300 bg-white px-2.5 text-lg font-bold text-slate-950 tabular-nums focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor={`row-unit-${row.rowKey}`}
                      className="mb-1.5 block text-base font-bold text-slate-800"
                    >
                      Unidad
                    </label>
                    <select
                      id={`row-unit-${row.rowKey}`}
                      value={row.unit}
                      onChange={(e) =>
                        handleRowChange(
                          row.rowKey,
                          'unit',
                          e.target.value as UnitType,
                        )
                      }
                      className="min-h-[48px] w-full rounded-lg border-2 border-slate-300 bg-white px-2.5 text-base font-bold text-slate-950 focus:border-blue-600 focus:outline-none"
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
                      htmlFor={`row-desc-${row.rowKey}`}
                      className="mb-1.5 block text-base font-bold text-slate-800"
                    >
                      Descripción
                    </label>
                    <input
                      id={`row-desc-${row.rowKey}`}
                      type="text"
                      placeholder="Nombre del producto"
                      value={row.description}
                      onChange={(e) =>
                        handleRowChange(
                          row.rowKey,
                          'description',
                          e.target.value,
                        )
                      }
                      className="min-h-[48px] w-full rounded-lg border-2 border-slate-300 bg-white px-3 text-base font-semibold text-slate-950 focus:border-blue-600 focus:outline-none sm:text-lg"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`row-price-${row.rowKey}`}
                      className="mb-1.5 block text-base font-bold text-slate-800"
                    >
                      Importe (S/)
                    </label>
                    <input
                      id={`row-price-${row.rowKey}`}
                      type="number"
                      step="0.10"
                      min="0"
                      placeholder="0.00"
                      value={row.totalPrice}
                      onChange={(e) =>
                        handleRowChange(
                          row.rowKey,
                          'totalPrice',
                          e.target.value,
                        )
                      }
                      className="min-h-[48px] w-full rounded-lg border-2 border-slate-300 bg-white px-2.5 text-lg font-bold text-slate-950 tabular-nums focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-end sm:col-span-1">
                    <button
                      type="button"
                      disabled={rows.length === 1}
                      onClick={() => handleRemoveRow(row.rowKey)}
                      aria-label={`Quitar fila ${idx + 1}`}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-lg border border-red-300 bg-white px-2.5 py-2 text-base font-bold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                    >
                      <Trash2
                        className="h-5 w-5 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="sm:hidden">Quitar</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* resumen y botones */}
          <div className="flex flex-col gap-4 border-t-2 border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-4 text-lg font-extrabold tabular-nums">
              <span className="text-slate-950">
                Total: {formatSoles(estimatedTotal)}
              </span>
              <span className="text-emerald-800">
                A cuenta: {formatSoles(safeAdvance)}
              </span>
              <span className="text-amber-900">
                Saldo: {formatSoles(estimatedBalance)}
              </span>
            </div>

            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-5 py-2.5 text-base font-bold text-slate-900 hover:bg-slate-100 sm:w-auto sm:text-lg"
              >
                <X className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Cancelar</span>
              </button>

              <button
                type="submit"
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-2.5 text-base font-black text-white shadow-sm hover:bg-blue-800 sm:w-auto sm:text-lg"
              >
                <Save className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Crear Pedido en Mesa</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export function NewOrderModal({ isOpen, onClose }: NewOrderModalProps) {
  if (!isOpen) {
    return null;
  }
  return <NewOrderModalContent onClose={onClose} />;
}
