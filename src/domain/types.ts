export const UNIT_TYPES = [
  'UND',
  'CJA',
  'DOC',
  'MEDIA_DOC',
  'PCK',
  'POTE',
  'OTRO',
] as const;

export type UnitType = (typeof UNIT_TYPES)[number];

export const ITEM_STATUSES = [
  'PENDING',
  'TO_PURCHASE',
  'ON_TABLE',
  'VERIFIED',
  'BOXED',
] as const;

export type ItemStatus = (typeof ITEM_STATUSES)[number];

export type GlobalTab = 'MESA_CLIENTES' | 'LISTA_COMPRAS';

export interface OrderItem {
  id: string;
  expectedQty: number;
  actualQtyOnTable: number;
  unit: UnitType;
  description: string;
  totalPrice: number;
  status: ItemStatus;
  assignedBoxNumber?: number;
}

export interface CustomerOrder {
  id: string;
  proformaNumber?: string;
  customerName: string;
  customerPhone?: string;
  totalBoxes: number;
  advancePayment: number;
  createdAt: string;
  isCompleted: boolean;
  items: OrderItem[];
}
