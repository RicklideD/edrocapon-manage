import { getOrderSummary } from '../domain/orderStateMachine';
import type { CustomerOrder, ItemStatus, UnitType } from '../domain/types';

export type TrafficLightColor = 'RED' | 'AMBER' | 'GREEN';

export interface OrderTrafficLight {
  color: TrafficLightColor;
  dotClass: string;
  badgeClass: string;
  borderTopClass: string;
  tabLabel: string;
  headerLabel: string;
}

export function getOrderTrafficLight(order: CustomerOrder): OrderTrafficLight {
  const summary = getOrderSummary(order);

  if (summary.isAllBoxed) {
    return {
      color: 'GREEN',
      dotClass: 'bg-emerald-500',
      badgeClass: 'border-emerald-400 bg-emerald-100 text-emerald-950',
      borderTopClass: 'border-t-8 border-t-emerald-500',
      tabLabel: 'Listo en caja',
      headerLabel: '100% Listo y embalado',
    };
  }

  if (
    summary.totalItems === 0 ||
    summary.countsByStatus.PENDING > 0 ||
    summary.countsByStatus.TO_PURCHASE > 0
  ) {
    return {
      color: 'RED',
      dotClass: 'bg-red-500',
      badgeClass: 'border-red-300 bg-red-100 text-red-900',
      borderTopClass: 'border-t-8 border-t-red-500',
      tabLabel: 'Faltan productos',
      headerLabel: 'Faltan completar productos',
    };
  }

  return {
    color: 'AMBER',
    dotClass: 'bg-amber-500',
    badgeClass: 'border-amber-400 bg-amber-100 text-amber-950',
    borderTopClass: 'border-t-8 border-t-amber-500',
    tabLabel: 'En repaso / caja',
    headerLabel: 'En mesa: falta repasar o embalar',
  };
}

function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatOrderDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return 'Fecha no registrada';
  }
  const day = padTwo(date.getDate());
  const month = padTwo(date.getMonth() + 1);
  const year = date.getFullYear();
  const rawHours = date.getHours();
  const period = rawHours >= 12 ? 'PM' : 'AM';
  const hours12 = rawHours % 12 === 0 ? 12 : rawHours % 12;
  const minutes = padTwo(date.getMinutes());

  return `${day}/${month}/${year} - ${padTwo(hours12)}:${minutes} ${period}`;
}

export function formatOrderShortDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const day = padTwo(date.getDate());
  const month = padTwo(date.getMonth() + 1);
  const rawHours = date.getHours();
  const period = rawHours >= 12 ? 'PM' : 'AM';
  const hours12 = rawHours % 12 === 0 ? 12 : rawHours % 12;
  const minutes = padTwo(date.getMinutes());

  return `${day}/${month} · ${padTwo(hours12)}:${minutes} ${period}`;
}

export function formatSoles(value: number): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  return `S/ ${safeValue.toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const PRIMARY_UNIT_OPTIONS: ReadonlyArray<{
  value: UnitType;
  label: string;
  short: string;
}> = [
  { value: 'CJA', label: 'CJA (Caja)', short: 'cja' },
  { value: 'DOC', label: 'DOC (Docena)', short: 'doc' },
  { value: 'MEDIA_DOC', label: 'MEDIA_DOC (1/2 Doc.)', short: '1/2 doc' },
  { value: 'PCK', label: 'PCK (Paquete)', short: 'pck' },
  { value: 'UND', label: 'UND (Unidad)', short: 'und' },
  { value: 'POTE', label: 'POTE (Pote)', short: 'pote' },
  { value: 'OTRO', label: 'OTRO (Otro)', short: 'otro' },
];

export const UNIT_LABELS: Record<UnitType, string> = {
  CJA: 'Caja',
  DOC: 'Docena',
  MEDIA_DOC: '1/2 Docena',
  PCK: 'Paquete',
  UND: 'Unidad',
  POTE: 'Pote',
  OTRO: 'Otro',
};

export interface StatusMeta {
  label: string;
  shortLabel: string;
  badgeClass: string;
  barColorClass: string;
}

export const STATUS_META: Record<ItemStatus, StatusMeta> = {
  PENDING: {
    label: 'Pendiente',
    shortLabel: 'Pendientes',
    badgeClass: 'bg-slate-200 text-slate-900 border-slate-400',
    barColorClass: 'bg-slate-400',
  },
  TO_PURCHASE: {
    label: 'Por Pedir',
    shortLabel: 'Por Pedir',
    badgeClass: 'bg-orange-100 text-orange-950 border-orange-400',
    barColorClass: 'bg-orange-500',
  },
  ON_TABLE: {
    label: 'En Mesa',
    shortLabel: 'En Mesa',
    badgeClass: 'bg-sky-100 text-sky-950 border-sky-400',
    barColorClass: 'bg-sky-600',
  },
  VERIFIED: {
    label: 'Verificado',
    shortLabel: 'Verificados',
    badgeClass: 'bg-emerald-100 text-emerald-950 border-emerald-400',
    barColorClass: 'bg-emerald-600',
  },
  BOXED: {
    label: 'En Caja',
    shortLabel: 'En Caja',
    badgeClass: 'bg-indigo-100 text-indigo-950 border-indigo-400',
    barColorClass: 'bg-indigo-600',
  },
};

export interface ConfirmDialogRequest {
  title: string;
  description: string;
  confirmLabel: string;
  variant: 'danger' | 'success';
  onConfirm: () => void;
}
