import type { CustomerOrder, OrderItem, UnitType } from './types';
import { roundCurrency } from './orderStateMachine';

export interface ShoppingCustomerBreakdown {
  orderId: string;
  customerName: string;
  itemIds: string[];
  quantity: number;
  formattedLabel: string;
}

export interface AggregatedShoppingItem {
  key: string;
  displayDescription: string;
  unit: UnitType;
  unitShortLabel: string;
  totalQuantityToBuy: number;
  estimatedTotalCost: number;
  customerBreakdowns: ShoppingCustomerBreakdown[];
  breakdownSummary: string;
}

const UNIT_SHORT_LABELS: Record<UnitType, string> = {
  UND: 'und',
  CJA: 'cja',
  DOC: 'doc',
  MEDIA_DOC: '1/2 doc',
  PCK: 'pck',
  POTE: 'pote',
  OTRO: 'otro',
};

export function isActiveOrderSpec(order: CustomerOrder): boolean {
  return !order.isCompleted;
}

export function isItemToPurchaseSpec(item: OrderItem): boolean {
  return item.status === 'TO_PURCHASE';
}

export function normalizeProductDescription(description: string): string {
  return description
    .trim()
    .replace(/\s+/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

export function formatUnitShort(unit: UnitType): string {
  return UNIT_SHORT_LABELS[unit];
}

export function aggregateShoppingList(
  ordersInput: CustomerOrder[] | Record<string, CustomerOrder>,
): AggregatedShoppingItem[] {
  const orders = Array.isArray(ordersInput)
    ? ordersInput
    : Object.values(ordersInput);

  interface MutableGroup {
    key: string;
    displayDescription: string;
    unit: UnitType;
    unitShortLabel: string;
    totalQuantityToBuy: number;
    estimatedTotalCost: number;
    byOrder: Map<
      string,
      {
        orderId: string;
        customerName: string;
        itemIds: string[];
        quantity: number;
      }
    >;
  }

  const groups = new Map<string, MutableGroup>();

  for (const order of orders) {
    if (!isActiveOrderSpec(order)) {
      continue;
    }

    for (const item of order.items) {
      if (!isItemToPurchaseSpec(item)) {
        continue;
      }

      const normalizedDesc = normalizeProductDescription(item.description);
      const key = `${normalizedDesc}::${item.unit}`;
      const unitShortLabel = formatUnitShort(item.unit);

      let group = groups.get(key);
      if (!group) {
        group = {
          key,
          displayDescription: item.description.trim().replace(/\s+/g, ' '),
          unit: item.unit,
          unitShortLabel,
          totalQuantityToBuy: 0,
          estimatedTotalCost: 0,
          byOrder: new Map(),
        };
        groups.set(key, group);
      }

      group.totalQuantityToBuy += item.expectedQty;
      group.estimatedTotalCost = roundCurrency(
        group.estimatedTotalCost + item.totalPrice,
      );

      const existingOrderEntry = group.byOrder.get(order.id);
      if (existingOrderEntry) {
        existingOrderEntry.quantity += item.expectedQty;
        existingOrderEntry.itemIds.push(item.id);
      } else {
        group.byOrder.set(order.id, {
          orderId: order.id,
          customerName: order.customerName,
          itemIds: [item.id],
          quantity: item.expectedQty,
        });
      }
    }
  }

  const result: AggregatedShoppingItem[] = [];

  for (const group of groups.values()) {
    const customerBreakdowns: ShoppingCustomerBreakdown[] = [];
    for (const entry of group.byOrder.values()) {
      customerBreakdowns.push({
        orderId: entry.orderId,
        customerName: entry.customerName,
        itemIds: entry.itemIds,
        quantity: entry.quantity,
        formattedLabel: `${entry.customerName}: ${entry.quantity} ${group.unitShortLabel}`,
      });
    }

    result.push({
      key: group.key,
      displayDescription: group.displayDescription,
      unit: group.unit,
      unitShortLabel: group.unitShortLabel,
      totalQuantityToBuy: group.totalQuantityToBuy,
      estimatedTotalCost: group.estimatedTotalCost,
      customerBreakdowns,
      breakdownSummary: customerBreakdowns
        .map((b) => b.formattedLabel)
        .join(', '),
    });
  }

  result.sort((a, b) =>
    a.displayDescription.localeCompare(b.displayDescription, 'es-PE'),
  );

  return result;
}
