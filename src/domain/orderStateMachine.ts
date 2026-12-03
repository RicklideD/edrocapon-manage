import type { CustomerOrder, ItemStatus, OrderItem } from './types';

export const ALLOWED_TRANSITIONS: Record<ItemStatus, readonly ItemStatus[]> = {
  PENDING: ['ON_TABLE', 'TO_PURCHASE'],
  TO_PURCHASE: ['ON_TABLE'],
  ON_TABLE: ['VERIFIED', 'TO_PURCHASE', 'PENDING'],
  VERIFIED: ['BOXED', 'ON_TABLE'],
  BOXED: ['VERIFIED'],
};

export const HUMAN_STATUS_ACTION_LABELS: Record<ItemStatus, string> = {
  ON_TABLE: 'Marcado en mesa',
  TO_PURCHASE: 'Enviado a lista de compras',
  VERIFIED: 'Verificado en repaso',
  BOXED: 'Guardado en caja',
  PENDING: 'Devuelto a pendiente',
};

export interface TransitionOptions {
  boxNumber?: number;
  maxBoxes?: number;
}

export type TransitionValidationResult =
  | { valid: true }
  | { valid: false; reason: string };

export type TransitionResult =
  | { ok: true; item: OrderItem }
  | { ok: false; error: string };

export interface OrderSummary {
  totalAmount: number;
  advancePayment: number;
  pendingBalance: number;
  totalItems: number;
  countsByStatus: Record<ItemStatus, number>;
  isReadyForBoxes: boolean;
  isAllBoxed: boolean;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getAllowedNextStatuses(
  status: ItemStatus,
): readonly ItemStatus[] {
  return ALLOWED_TRANSITIONS[status];
}

export function canTransitionItem(
  item: OrderItem,
  targetStatus: ItemStatus,
  options?: TransitionOptions,
): TransitionValidationResult {
  const allowed = ALLOWED_TRANSITIONS[item.status];
  if (!allowed.includes(targetStatus)) {
    return {
      valid: false,
      reason: `Transición no permitida de ${item.status} a ${targetStatus}.`,
    };
  }

  if (item.status === 'ON_TABLE' && targetStatus === 'VERIFIED') {
    if (item.actualQtyOnTable !== item.expectedQty) {
      return {
        valid: false,
        reason: `Cantidad en mesa (${item.actualQtyOnTable}) no coincide con la boleta (${item.expectedQty}).`,
      };
    }
  }

  if (item.status === 'VERIFIED' && targetStatus === 'BOXED') {
    const targetBox = options?.boxNumber ?? item.assignedBoxNumber;
    if (
      targetBox === undefined ||
      !Number.isInteger(targetBox) ||
      targetBox < 1
    ) {
      return {
        valid: false,
        reason: 'Se requiere un número de caja válido (>= 1) para embalar.',
      };
    }
    if (options?.maxBoxes !== undefined && targetBox > options.maxBoxes) {
      return {
        valid: false,
        reason: `La caja #${targetBox} excede el total de cajas del pedido (${options.maxBoxes}).`,
      };
    }
  }

  return { valid: true };
}

export function transitionOrderItem(
  item: OrderItem,
  targetStatus: ItemStatus,
  options?: TransitionOptions,
): TransitionResult {
  const validation = canTransitionItem(item, targetStatus, options);
  if (!validation.valid) {
    return { ok: false, error: validation.reason };
  }

  const nextItem: OrderItem = {
    ...item,
    status: targetStatus,
  };

  if (
    (item.status === 'PENDING' || item.status === 'TO_PURCHASE') &&
    targetStatus === 'ON_TABLE'
  ) {
    nextItem.actualQtyOnTable = item.expectedQty;
    nextItem.assignedBoxNumber = undefined;
  } else if (item.status === 'VERIFIED' && targetStatus === 'ON_TABLE') {
    nextItem.assignedBoxNumber = undefined;
  } else if (
    item.status === 'ON_TABLE' &&
    (targetStatus === 'PENDING' || targetStatus === 'TO_PURCHASE')
  ) {
    nextItem.actualQtyOnTable = 0;
    nextItem.assignedBoxNumber = undefined;
  } else if (item.status === 'VERIFIED' && targetStatus === 'BOXED') {
    nextItem.assignedBoxNumber = options?.boxNumber ?? item.assignedBoxNumber;
  } else if (item.status === 'BOXED' && targetStatus === 'VERIFIED') {
    nextItem.assignedBoxNumber = undefined;
  }

  return { ok: true, item: nextItem };
}

export function getOrderSummary(order: CustomerOrder): OrderSummary {
  const countsByStatus: Record<ItemStatus, number> = {
    PENDING: 0,
    TO_PURCHASE: 0,
    ON_TABLE: 0,
    VERIFIED: 0,
    BOXED: 0,
  };

  let rawTotal = 0;
  for (const item of order.items) {
    countsByStatus[item.status] += 1;
    rawTotal += item.totalPrice;
  }

  const totalAmount = roundCurrency(rawTotal);
  const advancePayment = roundCurrency(order.advancePayment);
  const pendingBalance = roundCurrency(totalAmount - advancePayment);
  const totalItems = order.items.length;

  const isReadyForBoxes =
    totalItems > 0 &&
    order.items.every(
      (item) => item.status === 'VERIFIED' || item.status === 'BOXED',
    );

  const isAllBoxed =
    totalItems > 0 && order.items.every((item) => item.status === 'BOXED');

  return {
    totalAmount,
    advancePayment,
    pendingBalance,
    totalItems,
    countsByStatus,
    isReadyForBoxes,
    isAllBoxed,
  };
}

export function canCompleteOrder(
  order: CustomerOrder,
): TransitionValidationResult {
  if (order.items.length === 0) {
    return {
      valid: false,
      reason: 'No se puede cerrar un pedido sin artículos.',
    };
  }

  const unboxedCount = order.items.filter(
    (item) => item.status !== 'BOXED',
  ).length;
  if (unboxedCount > 0) {
    return {
      valid: false,
      reason: `Faltan ${unboxedCount} artículo(s) por embalar en caja antes de cerrar el pedido.`,
    };
  }

  return { valid: true };
}
