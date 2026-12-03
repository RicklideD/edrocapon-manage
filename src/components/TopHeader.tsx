import { useRef, useState } from 'react';
import {
  ClipboardList,
  Download,
  HardDrive,
  Layers,
  PlusCircle,
  ShoppingCart,
  Upload,
  X,
} from 'lucide-react';
import { useOrderStore } from '../store/useOrderStore';
import type { ConfirmDialogRequest } from './uiHelpers';

interface TopHeaderProps {
  onOpenNewOrder: () => void;
  onRequestConfirm: (req: ConfirmDialogRequest) => void;
}

export function TopHeader({
  onOpenNewOrder,
  onRequestConfirm,
}: TopHeaderProps) {
  const orders = useOrderStore((state) => state.orders);
  const activeGlobalTab = useOrderStore((state) => state.activeGlobalTab);
  const setActiveGlobalTab = useOrderStore((state) => state.setActiveGlobalTab);
  const exportBackupJSON = useOrderStore((state) => state.exportBackupJSON);
  const importBackupJSON = useOrderStore((state) => state.importBackupJSON);

  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [backupMessage, setBackupMessage] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeOrders = Object.values(orders).filter((o) => !o.isCompleted);
  const activeOrdersCount = activeOrders.length;

  let toPurchaseItemsCount = 0;
  for (const order of activeOrders) {
    for (const item of order.items) {
      if (item.status === 'TO_PURCHASE') {
        toPurchaseItemsCount += 1;
      }
    }
  }

  const handleExportBackup = () => {
    const json = exportBackupJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const today = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.download = `edroc-respaldo-${today}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setBackupMessage({
      type: 'ok',
      text: `Respaldo descargado (edroc-respaldo-${today}.json).`,
    });
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const rawText = typeof reader.result === 'string' ? reader.result : '';
      onRequestConfirm({
        title: '¿Reemplazar pedidos actuales con este respaldo?',
        description: `Se cargará el archivo "${file.name}". Los pedidos actuales serán reemplazados (puedes usar DESHACER si te equivocas).`,
        confirmLabel: 'Sí, importar respaldo',
        variant: 'danger',
        onConfirm: () => {
          const result = importBackupJSON(rawText);
          if (result.ok) {
            setBackupMessage({
              type: 'ok',
              text: 'Respaldo importado correctamente.',
            });
            setIsBackupOpen(false);
          } else {
            setBackupMessage({
              type: 'error',
              text: result.error,
            });
          }
        },
      });
    };
    reader.onerror = () => {
      setBackupMessage({
        type: 'error',
        text: 'No se pudo leer el archivo seleccionado.',
      });
    };
    reader.readAsText(file);
  };

  return (
    <>
      <header className="border-b-2 border-slate-300 bg-white">
        <div className="mx-auto max-w-7xl px-3.5 py-3.5 sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* EDROC */}
            <div className="flex min-w-0 items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Layers className="h-6 w-6 shrink-0" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-2xl font-black tracking-tight text-slate-950">
                    EDROC
                  </h1>
                  <p className="text-base font-bold tracking-tight text-slate-700">
                    Control de Mesa y Pedidos
                  </p>
                </div>
              </div>
            </div>

            {/* botones de seguridad y Nuevo Pedido */}
            <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center lg:w-auto">
              <button
                type="button"
                onClick={() => {
                  setBackupMessage(null);
                  setIsBackupOpen(true);
                }}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-slate-50 px-3.5 py-2.5 text-center text-base font-bold text-slate-800 transition-colors hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 sm:w-auto sm:px-4"
              >
                <HardDrive
                  className="h-5 w-5 shrink-0 text-slate-700"
                  aria-hidden="true"
                />
                <span>Respaldo (Exportar/Importar JSON)</span>
              </button>

              <button
                type="button"
                onClick={onOpenNewOrder}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-base font-extrabold text-white shadow-sm transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 sm:w-auto sm:text-lg"
              >
                <PlusCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span> Nuevo Pedido / Boleta</span>
              </button>
            </div>
          </div>

          {/* dos pestañas globales grandes */}
          <nav
            aria-label="Vistas principales de EDROC"
            className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
          >
            <button
              type="button"
              onClick={() => setActiveGlobalTab('MESA_CLIENTES')}
              aria-pressed={activeGlobalTab === 'MESA_CLIENTES'}
              className={`flex min-h-[54px] w-full items-center justify-between gap-3 rounded-xl border-2 px-3.5 py-2.5 text-left text-base font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 sm:text-lg ${
                activeGlobalTab === 'MESA_CLIENTES'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
              }`}
            >
              <span className="inline-flex min-w-0 items-center gap-2.5">
                <ClipboardList
                  className="h-5 w-5 shrink-0"
                  aria-hidden="true"
                />
                <span className="leading-snug">Mesa por Clientes</span>
              </span>
              <span
                className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-3 py-1 text-base font-extrabold tabular-nums ${
                  activeGlobalTab === 'MESA_CLIENTES'
                    ? 'bg-slate-700 text-white'
                    : 'bg-slate-200 text-slate-900'
                }`}
              >
                {activeOrdersCount}{' '}
                {activeOrdersCount === 1 ? 'activo' : 'activos'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveGlobalTab('LISTA_COMPRAS')}
              aria-pressed={activeGlobalTab === 'LISTA_COMPRAS'}
              className={`flex min-h-[54px] w-full items-center justify-between gap-3 rounded-xl border-2 px-3.5 py-2.5 text-left text-base font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 sm:text-lg ${
                activeGlobalTab === 'LISTA_COMPRAS'
                  ? 'border-orange-700 bg-orange-600 text-white'
                  : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
              }`}
            >
              <span className="inline-flex min-w-0 items-center gap-2.5">
                <ShoppingCart
                  className="h-5 w-5 shrink-0"
                  aria-hidden="true"
                />
                <span className="leading-snug">
                  Lista de Compras (Pedir a Vecinos/Distribuidores)
                </span>
              </span>
              {toPurchaseItemsCount > 0 ? (
                <span
                  className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-3 py-1 text-base font-extrabold tabular-nums ${
                    activeGlobalTab === 'LISTA_COMPRAS'
                      ? 'bg-white text-orange-800'
                      : 'bg-red-600 text-white'
                  }`}
                >
                  {toPurchaseItemsCount} por pedir
                </span>
              ) : (
                <span
                  className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-3 py-1 text-base font-bold tabular-nums ${
                    activeGlobalTab === 'LISTA_COMPRAS'
                      ? 'bg-orange-700 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  0
                </span>
              )}
            </button>
          </nav>
        </div>
      </header>

      {/* modal de respaldo json */}
      {isBackupOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="backup-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-slate-300 bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="backup-modal-title"
                  className="text-xl font-extrabold text-slate-950"
                >
                  Respaldo de Pedidos (JSON)
                </h2>
                <p className="mt-1 text-base font-medium text-slate-700">
                  Guarda una copia de seguridad en tu computadora o celular, o
                  recupera un archivo guardado.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsBackupOpen(false)}
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-base font-bold text-slate-800 hover:bg-slate-200"
              >
                <X className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Cerrar</span>
              </button>
            </div>

            {backupMessage && (
              <div
                className={`mt-4 rounded-xl border-2 p-3 text-base font-bold ${
                  backupMessage.type === 'ok'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                    : 'border-red-300 bg-red-50 text-red-950'
                }`}
              >
                {backupMessage.text}
              </div>
            )}

            <div className="mt-5 flex flex-col gap-3">
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-base font-extrabold text-white transition-colors hover:bg-slate-800 sm:text-lg"
              >
                <Download className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Exportar Respaldo JSON</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 py-3 text-base font-extrabold text-slate-900 transition-colors hover:bg-slate-100 sm:text-lg"
              >
                <Upload className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Importar Respaldo JSON</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
