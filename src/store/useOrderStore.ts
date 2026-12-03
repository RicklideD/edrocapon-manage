import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  HUMAN_STATUS_ACTION_LABELS,
  canCompleteOrder,
  roundCurrency,
  transitionOrderItem,
} from '../domain/orderStateMachine';
import type { TransitionOptions } from '../domain/orderStateMachine';
import { ITEM_STATUSES, UNIT_TYPES } from '../domain/types';
import type {
  CustomerOrder,
  GlobalTab,
  ItemStatus,
  OrderItem,
  UnitType,
} from '../domain/types';

export interface OrderSnapshot {
  orders: Record<string, CustomerOrder>;
  label: string;
}

export interface NewOrderItemInput {
  expectedQty: number;
  unit: UnitType;
  description: string;
  totalPrice: number;
  status?: Extract<ItemStatus, 'PENDING' | 'TO_PURCHASE' | 'ON_TABLE'>;
}

export interface NewOrderInput {
  customerName: string;
  proformaNumber?: string;
  customerPhone?: string;
  advancePayment?: number;
  totalBoxes?: number;
  createdAt?: string;
  items?: NewOrderItemInput[];
}

export type StoreActionResult =
  | { ok: true }
  | { ok: false; error: string };

export interface OrderStoreState {
  orders: Record<string, CustomerOrder>;
  activeOrderId: string | null;
  activeGlobalTab: GlobalTab;
  lastActionSnapshot: OrderSnapshot | null;

  setActiveOrder: (orderId: string | null) => void;
  setActiveGlobalTab: (tab: GlobalTab) => void;
  addOrder: (input: NewOrderInput) => string;
  deleteOrder: (orderId: string) => void;
  addItemToOrder: (
    orderId: string,
    item: NewOrderItemInput,
  ) => StoreActionResult;
  deleteItemFromOrder: (orderId: string, itemId: string) => StoreActionResult;
  transitionItemStatus: (
    orderId: string,
    itemId: string,
    targetStatus: ItemStatus,
    options?: TransitionOptions,
  ) => StoreActionResult;
  updateActualQtyOnTable: (
    orderId: string,
    itemId: string,
    actualQty: number,
  ) => StoreActionResult;
  addBoxToOrder: (orderId: string) => StoreActionResult;
  assignItemToBox: (
    orderId: string,
    itemId: string,
    boxNumber: number,
  ) => StoreActionResult;
  markOrderCompleted: (orderId: string) => StoreActionResult;
  updateAdvancePayment: (
    orderId: string,
    advancePayment: number,
  ) => StoreActionResult;
  markShoppingGroupOnTable: (
    targets: Array<{ orderId: string; itemIds: string[] }>,
    groupLabel: string,
  ) => StoreActionResult;
  clearActionSnapshot: () => void;
  undoLastAction: () => boolean;
  exportBackupJSON: () => string;
  importBackupJSON: (rawJson: string) => StoreActionResult;
}

function createUniqueId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  const timePart = Date.now().toString(36);
  const randPart = Math.random().toString(36).slice(2, 10);
  return `${timePart}-${randPart}`;
}

function cloneOrders(
  orders: Record<string, CustomerOrder>,
): Record<string, CustomerOrder> {
  return structuredClone(orders);
}



function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidUnit(value: unknown): value is UnitType {
  return typeof value === 'string' && (UNIT_TYPES as readonly string[]).includes(value);
}

function isValidStatus(value: unknown): value is ItemStatus {
  return (
    typeof value === 'string' &&
    (ITEM_STATUSES as readonly string[]).includes(value)
  );
}

function isValidOrderItem(value: unknown): value is OrderItem {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.expectedQty === 'number' &&
    Number.isFinite(value.expectedQty) &&
    value.expectedQty > 0 &&
    typeof value.actualQtyOnTable === 'number' &&
    Number.isFinite(value.actualQtyOnTable) &&
    value.actualQtyOnTable >= 0 &&
    isValidUnit(value.unit) &&
    typeof value.description === 'string' &&
    typeof value.totalPrice === 'number' &&
    Number.isFinite(value.totalPrice) &&
    value.totalPrice >= 0 &&
    isValidStatus(value.status) &&
    (value.assignedBoxNumber === undefined ||
      (typeof value.assignedBoxNumber === 'number' &&
        Number.isInteger(value.assignedBoxNumber) &&
        value.assignedBoxNumber >= 1))
  );
}

function isValidCustomerOrder(value: unknown): value is CustomerOrder {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.customerName === 'string' &&
    typeof value.totalBoxes === 'number' &&
    Number.isInteger(value.totalBoxes) &&
    value.totalBoxes >= 1 &&
    typeof value.advancePayment === 'number' &&
    Number.isFinite(value.advancePayment) &&
    value.advancePayment >= 0 &&
    typeof value.createdAt === 'string' &&
    typeof value.isCompleted === 'boolean' &&
    (value.proformaNumber === undefined ||
      typeof value.proformaNumber === 'string') &&
    (value.customerPhone === undefined ||
      typeof value.customerPhone === 'string') &&
    Array.isArray(value.items) &&
    value.items.every(isValidOrderItem)
  );
}

function sanitizeCustomerOrder(raw: CustomerOrder): CustomerOrder {
  const parsedDate = Date.parse(raw.createdAt);
  const validCreatedAt = Number.isNaN(parsedDate)
    ? new Date().toISOString()
    : raw.createdAt;

  return {
    id: raw.id,
    proformaNumber: raw.proformaNumber,
    customerName: raw.customerName,
    customerPhone: raw.customerPhone,
    totalBoxes: raw.totalBoxes,
    advancePayment: raw.advancePayment,
    createdAt: validCreatedAt,
    isCompleted: raw.isCompleted,
    items: raw.items.map((item) => ({
      id: item.id,
      expectedQty: item.expectedQty,
      actualQtyOnTable: item.actualQtyOnTable,
      unit: item.unit,
      description: item.description,
      totalPrice: item.totalPrice,
      status: item.status,
      assignedBoxNumber: item.assignedBoxNumber,
    })),
  };
}

function sanitizeOrdersMap(
  rawOrders: Record<string, CustomerOrder>,
): Record<string, CustomerOrder> {
  const sanitized: Record<string, CustomerOrder> = {};
  for (const [, orderValue] of Object.entries(rawOrders)) {
    if (isValidCustomerOrder(orderValue)) {
      const clean = sanitizeCustomerOrder(orderValue);
      sanitized[clean.id] = clean;
    }
  }
  return sanitized;
}

function parseBackupOrders(
  parsed: unknown,
): Record<string, CustomerOrder> | null {
  if (!isRecord(parsed)) return null;

  const candidateOrders =
    'orders' in parsed && isRecord(parsed.orders) ? parsed.orders : parsed;

  const entries = Object.entries(candidateOrders);
  const validated: Record<string, CustomerOrder> = {};

  for (const [, orderValue] of entries) {
    if (!isValidCustomerOrder(orderValue)) {
      return null;
    }
    const clean = sanitizeCustomerOrder(orderValue);
    validated[clean.id] = clean;
  }

  return validated;
}

export const useOrderStore = create<OrderStoreState>()(
  persist(
    (set, get) => ({
      orders: {},
      activeOrderId: null,
      activeGlobalTab: 'MESA_CLIENTES',
      lastActionSnapshot: null,

      setActiveOrder: (orderId) => {
        set({ activeOrderId: orderId });
      },

      setActiveGlobalTab: (tab) => {
        set({ activeGlobalTab: tab });
      },

      addOrder: (input) => {
        const orderId = `order-${createUniqueId()}`;
        const currentOrders = get().orders;
        const parsedCreatedAt = input.createdAt
          ? Date.parse(input.createdAt)
          : Number.NaN;
        const createdAt = Number.isNaN(parsedCreatedAt)
          ? new Date().toISOString()
          : new Date(parsedCreatedAt).toISOString();

        const items: OrderItem[] = (input.items ?? []).map((rawItem) => {
          const status = rawItem.status ?? 'PENDING';
          return {
            id: createUniqueId(),
            expectedQty: rawItem.expectedQty,
            actualQtyOnTable: status === 'ON_TABLE' ? rawItem.expectedQty : 0,
            unit: rawItem.unit,
            description: rawItem.description.trim(),
            totalPrice: roundCurrency(rawItem.totalPrice),
            status,
          };
        });

        const newOrder: CustomerOrder = {
          id: orderId,
          proformaNumber: input.proformaNumber?.trim() || undefined,
          customerName: input.customerName.trim(),
          customerPhone: input.customerPhone?.trim() || undefined,
          totalBoxes: Math.max(1, Math.floor(input.totalBoxes ?? 1)),
          advancePayment: roundCurrency(Math.max(0, input.advancePayment ?? 0)),
          createdAt,
          isCompleted: false,
          items,
        };

        set({
          lastActionSnapshot: {
            orders: cloneOrders(currentOrders),
            label: `Nuevo pedido: ${newOrder.customerName}`,
          },
          orders: {
            ...currentOrders,
            [orderId]: newOrder,
          },
          activeOrderId: orderId,
        });

        return orderId;
      },

      deleteOrder: (orderId) => {
        const currentOrders = get().orders;
        const target = currentOrders[orderId];
        if (!target) return;

        const nextOrders = { ...currentOrders };
        delete nextOrders[orderId];
        const nextActiveOrder = Object.values(nextOrders).find(
          (o) => !o.isCompleted,
        );

        set((state) => ({
          lastActionSnapshot: {
            orders: cloneOrders(currentOrders),
            label: `Eliminar pedido: ${target.customerName}`,
          },
          orders: nextOrders,
          activeOrderId:
            state.activeOrderId === orderId
              ? (nextActiveOrder?.id ?? null)
              : state.activeOrderId,
        }));
      },

      addItemToOrder: (orderId, itemInput) => {
        const currentOrders = get().orders;
        const targetOrder = currentOrders[orderId];
        if (!targetOrder || targetOrder.id !== orderId) {
          return { ok: false, error: 'Pedido no encontrado.' };
        }
        if (targetOrder.isCompleted) {
          return {
            ok: false,
            error: 'No se pueden agregar artículos a un pedido cerrado.',
          };
        }

        const status = itemInput.status ?? 'PENDING';
        const newItem: OrderItem = {
          id: createUniqueId(),
          expectedQty: itemInput.expectedQty,
          actualQtyOnTable: status === 'ON_TABLE' ? itemInput.expectedQty : 0,
          unit: itemInput.unit,
          description: itemInput.description.trim(),
          totalPrice: roundCurrency(itemInput.totalPrice),
          status,
        };

        const nextOrders: Record<string, CustomerOrder> = {};
        for (const [key, existingOrder] of Object.entries(currentOrders)) {
          if (key === orderId && existingOrder.id === orderId) {
            nextOrders[key] = {
              ...existingOrder,
              items: [...existingOrder.items.map((it) => ({ ...it })), newItem],
            };
          } else {
            nextOrders[key] = existingOrder;
          }
        }

        set({
          lastActionSnapshot: {
            orders: cloneOrders(currentOrders),
            label: `Agregar producto a ${targetOrder.customerName}`,
          },
          orders: nextOrders,
        });

        return { ok: true };
      },

      deleteItemFromOrder: (orderId, itemId) => {
        const currentOrders = get().orders;
        const order = currentOrders[orderId];
        if (!order) {
          return { ok: false, error: 'Pedido no encontrado.' };
        }
        if (order.isCompleted) {
          return {
            ok: false,
            error: 'No se pueden eliminar artículos de un pedido cerrado.',
          };
        }

        const item = order.items.find((i) => i.id === itemId);
        if (!item) {
          return { ok: false, error: 'Artículo no encontrado.' };
        }

        set({
          lastActionSnapshot: {
            orders: cloneOrders(currentOrders),
            label: `Eliminar "${item.description}"`,
          },
          orders: {
            ...currentOrders,
            [orderId]: {
              ...order,
              items: order.items.filter((i) => i.id !== itemId),
            },
          },
        });

        return { ok: true };
      },

      transitionItemStatus: (orderId, itemId, targetStatus, options) => {
        const currentOrders = get().orders;
        const order = currentOrders[orderId];
        if (!order) {
          return { ok: false, error: 'Pedido no encontrado.' };
        }
        if (order.isCompleted) {
          return {
            ok: false,
            error: 'El pedido ya está cerrado y no admite cambios de estado.',
          };
        }

        const itemIndex = order.items.findIndex((i) => i.id === itemId);
        if (itemIndex === -1) {
          return { ok: false, error: 'Artículo no encontrado.' };
        }

        const currentItem = order.items[itemIndex];
        const transition = transitionOrderItem(currentItem, targetStatus, {
          ...options,
          maxBoxes: options?.maxBoxes ?? order.totalBoxes,
        });

        if (!transition.ok) {
          return { ok: false, error: transition.error };
        }

        const nextItems = [...order.items];
        nextItems[itemIndex] = transition.item;

        set({
          lastActionSnapshot: {
            orders: cloneOrders(currentOrders),
            label: `${currentItem.description}: ${HUMAN_STATUS_ACTION_LABELS[targetStatus]}`,
          },
          orders: {
            ...currentOrders,
            [orderId]: {
              ...order,
              items: nextItems,
            },
          },
        });

        return { ok: true };
      },

      updateActualQtyOnTable: (orderId, itemId, actualQty) => {
        const currentOrders = get().orders;
        const order = currentOrders[orderId];
        if (!order) {
          return { ok: false, error: 'Pedido no encontrado.' };
        }
        if (order.isCompleted) {
          return {
            ok: false,
            error: 'El pedido ya está cerrado.',
          };
        }
        if (!Number.isFinite(actualQty) || actualQty < 0) {
          return {
            ok: false,
            error: 'La cantidad física debe ser un número mayor o igual a 0.',
          };
        }

        const itemIndex = order.items.findIndex((i) => i.id === itemId);
        if (itemIndex === -1) {
          return { ok: false, error: 'Artículo no encontrado.' };
        }

        const currentItem = order.items[itemIndex];
        const nextStatus: ItemStatus =
          currentItem.status === 'VERIFIED' &&
          actualQty !== currentItem.expectedQty
            ? 'ON_TABLE'
            : currentItem.status;

        const nextItems = [...order.items];
        nextItems[itemIndex] = {
          ...currentItem,
          actualQtyOnTable: actualQty,
          status: nextStatus,
        };

        set({
          lastActionSnapshot: {
            orders: cloneOrders(currentOrders),
            label: `Ajustar cantidad en mesa: ${currentItem.description}`,
          },
          orders: {
            ...currentOrders,
            [orderId]: {
              ...order,
              items: nextItems,
            },
          },
        });

        return { ok: true };
      },

      addBoxToOrder: (orderId) => {
        const currentOrders = get().orders;
        const order = currentOrders[orderId];
        if (!order) {
          return { ok: false, error: 'Pedido no encontrado.' };
        }
        if (order.isCompleted) {
          return { ok: false, error: 'El pedido ya está cerrado.' };
        }

        const nextTotalBoxes = order.totalBoxes + 1;

        set({
          lastActionSnapshot: {
            orders: cloneOrders(currentOrders),
            label: `Agregar Caja #${nextTotalBoxes} a ${order.customerName}`,
          },
          orders: {
            ...currentOrders,
            [orderId]: {
              ...order,
              totalBoxes: nextTotalBoxes,
            },
          },
        });

        return { ok: true };
      },

      assignItemToBox: (orderId, itemId, boxNumber) => {
        const currentOrders = get().orders;
        const order = currentOrders[orderId];
        if (!order) {
          return { ok: false, error: 'Pedido no encontrado.' };
        }
        if (order.isCompleted) {
          return { ok: false, error: 'El pedido ya está cerrado.' };
        }
        if (!Number.isInteger(boxNumber) || boxNumber < 1) {
          return {
            ok: false,
            error: 'El número de caja debe ser un entero mayor o igual a 1.',
          };
        }
        if (boxNumber > order.totalBoxes) {
          return {
            ok: false,
            error: `La Caja #${boxNumber} no existe (máximo: ${order.totalBoxes}).`,
          };
        }

        const itemIndex = order.items.findIndex((i) => i.id === itemId);
        if (itemIndex === -1) {
          return { ok: false, error: 'Artículo no encontrado.' };
        }

        const currentItem = order.items[itemIndex];

        if (currentItem.status === 'VERIFIED') {
          const transition = transitionOrderItem(currentItem, 'BOXED', {
            boxNumber,
            maxBoxes: order.totalBoxes,
          });
          if (!transition.ok) {
            return { ok: false, error: transition.error };
          }
          const nextItems = [...order.items];
          nextItems[itemIndex] = transition.item;

          set({
            lastActionSnapshot: {
              orders: cloneOrders(currentOrders),
              label: `${currentItem.description}: Guardado en caja (Caja ${boxNumber})`,
            },
            orders: {
              ...currentOrders,
              [orderId]: {
                ...order,
                items: nextItems,
              },
            },
          });
          return { ok: true };
        }

        if (currentItem.status === 'BOXED') {
          const nextItems = [...order.items];
          nextItems[itemIndex] = {
            ...currentItem,
            assignedBoxNumber: boxNumber,
          };

          set({
            lastActionSnapshot: {
              orders: cloneOrders(currentOrders),
              label: `${currentItem.description}: Cambiado a Caja ${boxNumber}`,
            },
            orders: {
              ...currentOrders,
              [orderId]: {
                ...order,
                items: nextItems,
              },
            },
          });
          return { ok: true };
        }

        return {
          ok: false,
          error:
            'Solo se pueden asignar a caja los artículos ya verificados (VERIFIED) o embalados (BOXED).',
        };
      },

      markOrderCompleted: (orderId) => {
        const currentOrders = get().orders;
        const order = currentOrders[orderId];
        if (!order) {
          return { ok: false, error: 'Pedido no encontrado.' };
        }
        if (order.isCompleted) {
          return { ok: true };
        }

        const validation = canCompleteOrder(order);
        if (!validation.valid) {
          return { ok: false, error: validation.reason };
        }

        const nextOrders: Record<string, CustomerOrder> = {
          ...currentOrders,
          [orderId]: {
            ...order,
            isCompleted: true,
          },
        };
        const nextActiveOrder = Object.values(nextOrders).find(
          (o) => !o.isCompleted,
        );

        set((state) => ({
          lastActionSnapshot: {
            orders: cloneOrders(currentOrders),
            label: `Cerrar pedido de ${order.customerName}`,
          },
          orders: nextOrders,
          activeOrderId:
            state.activeOrderId === orderId
              ? (nextActiveOrder?.id ?? null)
              : state.activeOrderId,
        }));

        return { ok: true };
      },

      updateAdvancePayment: (orderId, advancePayment) => {
        const currentOrders = get().orders;
        const order = currentOrders[orderId];
        if (!order) {
          return { ok: false, error: 'Pedido no encontrado.' };
        }
        if (order.isCompleted) {
          return { ok: false, error: 'El pedido ya está cerrado.' };
        }
        if (!Number.isFinite(advancePayment) || advancePayment < 0) {
          return {
            ok: false,
            error: 'El monto a cuenta debe ser mayor o igual a 0.',
          };
        }

        const rounded = roundCurrency(advancePayment);

        set({
          lastActionSnapshot: {
            orders: cloneOrders(currentOrders),
            label: `Actualizar abono de ${order.customerName}`,
          },
          orders: {
            ...currentOrders,
            [orderId]: {
              ...order,
              advancePayment: rounded,
            },
          },
        });

        return { ok: true };
      },

      markShoppingGroupOnTable: (targets, groupLabel) => {
        const currentOrders = get().orders;
        const nextOrders = cloneOrders(currentOrders);
        let updatedCount = 0;

        for (const target of targets) {
          const order = nextOrders[target.orderId];
          if (!order || order.isCompleted) {
            continue;
          }

          const itemIdSet = new Set(target.itemIds);
          order.items = order.items.map((item) => {
            if (!itemIdSet.has(item.id) || item.status !== 'TO_PURCHASE') {
              return item;
            }
            const transition = transitionOrderItem(item, 'ON_TABLE');
            if (transition.ok) {
              updatedCount += 1;
              return transition.item;
            }
            return item;
          });
        }

        if (updatedCount === 0) {
          return {
            ok: false,
            error: 'No se encontraron artículos pendientes por recibir en mesa.',
          };
        }

        set({
          lastActionSnapshot: {
            orders: cloneOrders(currentOrders),
            label: `${groupLabel}: Marcado en mesa`,
          },
          orders: nextOrders,
        });

        return { ok: true };
      },

      clearActionSnapshot: () => {
        set({ lastActionSnapshot: null });
      },

      undoLastAction: () => {
        const snapshot = get().lastActionSnapshot;
        if (!snapshot) return false;

        const restoredOrders = cloneOrders(snapshot.orders);
        const restoredIds = Object.keys(restoredOrders);
        const currentActiveId = get().activeOrderId;
        const nextActiveId =
          currentActiveId && currentActiveId in restoredOrders
            ? currentActiveId
            : (restoredIds[0] ?? null);

        set({
          orders: restoredOrders,
          activeOrderId: nextActiveId,
          lastActionSnapshot: null,
        });

        return true;
      },

      exportBackupJSON: () => {
        const payload = {
          version: 1,
          exportedAt: new Date().toISOString(),
          orders: get().orders,
        };
        return JSON.stringify(payload, null, 2);
      },

      importBackupJSON: (rawJson) => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(rawJson);
        } catch {
          return { ok: false, error: 'El archivo JSON no tiene un formato válido.' };
        }

        const validatedOrders = parseBackupOrders(parsed);
        if (!validatedOrders) {
          return {
            ok: false,
            error:
              'La estructura del respaldo no corresponde a pedidos válidos del sistema.',
          };
        }

        const currentOrders = get().orders;
        const importedIds = Object.keys(validatedOrders);

        set({
          lastActionSnapshot: {
            orders: cloneOrders(currentOrders),
            label: 'Importar respaldo JSON',
          },
          orders: validatedOrders,
          activeOrderId: importedIds[0] ?? null,
        });

        return { ok: true };
      },
    }),
    {
      name: 'almacen-mesa-orders-v1',
      partialize: (state) => ({
        orders: state.orders,
        activeOrderId: state.activeOrderId,
        activeGlobalTab: state.activeGlobalTab,
      }),
      merge: (persistedState, currentState) => {
        if (!isRecord(persistedState)) {
          return currentState;
        }
        const persistedOrders = isRecord(persistedState.orders)
          ? sanitizeOrdersMap(
              persistedState.orders as Record<string, CustomerOrder>,
            )
          : currentState.orders;

        const nextActiveOrderId =
          typeof persistedState.activeOrderId === 'string' &&
          persistedState.activeOrderId in persistedOrders
            ? persistedState.activeOrderId
            : (Object.keys(persistedOrders)[0] ?? null);

        const nextGlobalTab: GlobalTab =
          persistedState.activeGlobalTab === 'LISTA_COMPRAS'
            ? 'LISTA_COMPRAS'
            : 'MESA_CLIENTES';

        return {
          ...currentState,
          orders: persistedOrders,
          activeOrderId: nextActiveOrderId,
          activeGlobalTab: nextGlobalTab,
        };
      },
    },
  ),
);
