import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getOrderSummary } from '../domain/orderStateMachine';
import { formatUnitShort } from '../domain/shoppingAggregator';
import type { CustomerOrder } from '../domain/types';
import { formatOrderDateTime, formatSoles } from '../components/uiHelpers';

interface JsPdfWithAutoTable extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

function sanitizePdfText(value: string): string {
  return value
    .replace(/[\u2014\u2013]/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/[^\u0020-\u007E\u00A0-\u00FF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildFileSlug(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'cliente';
}

export function generateOrderPdf(
  order: CustomerOrder,
  options?: { issuedAt?: string },
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  }) as JsPdfWithAutoTable;

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  const summary = getOrderSummary(order);
  const issuedIso = options?.issuedAt ?? new Date().toISOString();
  const orderDateText = sanitizePdfText(formatOrderDateTime(order.createdAt));
  const issuedDateText = sanitizePdfText(formatOrderDateTime(issuedIso));
  const boxesLabel = `${order.totalBoxes} ${order.totalBoxes === 1 ? 'caja' : 'cajas'}`;

  // Encabezado principal de negocio
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(marginX, 14, contentWidth, 18, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('EDROC - Proforma / Resumen de Pedido', marginX + 5, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Control de Mesa y Pedidos', marginX + 5, 28);

  if (order.proformaNumber) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(
      sanitizePdfText(`N° Proforma: ${order.proformaNumber}`),
      pageWidth - marginX - 5,
      24,
      { align: 'right' },
    );
  }

  // Cuadro de datos del cliente y emisión
  const metaStartY = 36;
  const metaHeight = 28;
  doc.setFillColor(248, 250, 252); // slate-50
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.roundedRect(marginX, metaStartY, contentWidth, metaHeight, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);

  doc.setFont('helvetica', 'bold');
  doc.text('Cliente:', marginX + 4, metaStartY + 7);
  doc.setFont('helvetica', 'normal');
  doc.text(
    sanitizePdfText(order.customerName),
    marginX + 22,
    metaStartY + 7,
  );

  doc.setFont('helvetica', 'bold');
  doc.text('Teléfono:', marginX + 4, metaStartY + 14);
  doc.setFont('helvetica', 'normal');
  doc.text(
    order.customerPhone ? sanitizePdfText(order.customerPhone) : 'No registrado',
    marginX + 24,
    metaStartY + 14,
  );

  doc.setFont('helvetica', 'bold');
  doc.text('Total Cajas:', marginX + 4, metaStartY + 21);
  doc.setFont('helvetica', 'normal');
  doc.text(boxesLabel, marginX + 28, metaStartY + 21);

  const rightColX = marginX + contentWidth / 2 + 4;
  doc.setFont('helvetica', 'bold');
  doc.text('Fecha Pedido:', rightColX, metaStartY + 7);
  doc.setFont('helvetica', 'normal');
  doc.text(orderDateText, rightColX + 27, metaStartY + 7);

  doc.setFont('helvetica', 'bold');
  doc.text('Emisión / Cierre:', rightColX, metaStartY + 14);
  doc.setFont('helvetica', 'normal');
  doc.text(issuedDateText, rightColX + 32, metaStartY + 14);

  doc.setFont('helvetica', 'bold');
  doc.text('Artículos:', rightColX, metaStartY + 21);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `${summary.totalItems} ${summary.totalItems === 1 ? 'producto' : 'productos'}`,
    rightColX + 20,
    metaStartY + 21,
  );

  // Tabla detallada de productos
  const tableRows = order.items.map((item) => {
    const unitShort = formatUnitShort(item.unit);
    const boxText =
      item.assignedBoxNumber !== undefined
        ? `Caja ${item.assignedBoxNumber}`
        : 'Sin asignar';

    return [
      sanitizePdfText(`${item.expectedQty} ${unitShort}`),
      sanitizePdfText(item.description),
      sanitizePdfText(boxText),
      sanitizePdfText(formatSoles(item.totalPrice)),
    ];
  });

  const tableStartY = metaStartY + metaHeight + 6;

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: marginX, right: marginX, bottom: 20 },
    head: [
      [
        'Cant. y Unidad',
        'Descripción del Producto',
        'Caja Asignada',
        'Importe (S/)',
      ],
    ],
    body: tableRows,
    styles: {
      font: 'helvetica',
      fontSize: 9.5,
      cellPadding: 3,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'left',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 28, fontStyle: 'bold' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 28, halign: 'center' },
      3: { cellWidth: 30, halign: 'right', fontStyle: 'bold' },
    },
  });

  // Cuadro resumen financiero al pie
  let summaryY = (doc.lastAutoTable?.finalY ?? tableStartY) + 8;
  if (summaryY + 34 > pageHeight - 18) {
    doc.addPage();
    summaryY = 20;
  }

  const boxWidth = 82;
  const boxX = pageWidth - marginX - boxWidth;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(148, 163, 184);
  doc.roundedRect(boxX, summaryY, boxWidth, 28, 2, 2, 'FD');

  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'bold');
  doc.text('Total General (S/):', boxX + 4, summaryY + 7);
  doc.setTextColor(15, 23, 42);
  doc.text(
    sanitizePdfText(formatSoles(summary.totalAmount)),
    boxX + boxWidth - 4,
    summaryY + 7,
    { align: 'right' },
  );

  doc.setTextColor(51, 65, 85);
  doc.text('A Cuenta (S/):', boxX + 4, summaryY + 14.5);
  doc.setTextColor(6, 95, 70);
  doc.text(
    sanitizePdfText(formatSoles(summary.advancePayment)),
    boxX + boxWidth - 4,
    summaryY + 14.5,
    { align: 'right' },
  );

  doc.setDrawColor(203, 213, 225);
  doc.line(boxX + 3, summaryY + 18, boxX + boxWidth - 3, summaryY + 18);

  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Saldo Pendiente (S/):', boxX + 4, summaryY + 24.5);
  doc.text(
    sanitizePdfText(formatSoles(summary.pendingBalance)),
    boxX + boxWidth - 4,
    summaryY + 24.5,
    { align: 'right' },
  );

  // Pie de página con numeración
  const totalPages = doc.getNumberOfPages();
  for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
    doc.setPage(pageNum);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `EDROC - Control de Mesa y Pedidos | Página ${pageNum} de ${totalPages}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' },
    );
  }

  const slug = buildFileSlug(order.customerName);
  const datePart = issuedIso.slice(0, 10);
  doc.save(`edroc-proforma-${slug}-${datePart}.pdf`);
}
