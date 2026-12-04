# EDROC-Manage — Sistema de Control Logístico, Auditoría de Mesa y Pedidos

Aplicación web **Mobile-First** desarrollada con **React, TypeScript, Tailwind CSS y Zustand** para digitalizar y optimizar el flujo operativo de un negocio comercial mayorista: desde la recolección en almacén y compras a terceros, hasta la auditoría física en mesa, embalaje en múltiples cajas y emisión de boletas en PDF.

> **Contexto y Resolución de Problemas Reales:** Diseñada para eliminar errores de conteo manual, extravío de proformas en papel y cuellos de botella en mostrador, priorizando **accesibilidad visual**, **semántica web** y una experiencia intuitiva para usuarios no técnicos en entornos de alta demanda.

**[Demo](edroc-pedidos.vercel.app)**

---

## Stack Tecnológico y Herramientas

* **Core Frontend:** React 19, TypeScript (tipado estricto), Vite.
* **Estilos y Diseño Responsive:** Tailwind CSS, HTML5 semántico.
* **Gestión de Estado Global:** **Zustand** con middleware de persistencia (`localStorage`), actualizaciones inmutables y patrón *Memento/Snapshot* para deshacer acciones (`Undo`).
* **Patrones de Diseño y Arquitectura:** Máquina de Estados Finitos (*Finite State Machine*), separación estricta entre capa de dominio (`src/domain/`) e interfaz (`src/components/`), y agregación de datos en memoria.
* **Generación de Documentos e Iconografía:** `jsPDF`, `jspdf-autotable`, `lucide-react`.
* **Calidad de Código y Control de Versiones:** ESLint, TypeScript Compiler (`tsc`), Git & GitHub, despliegue continuo en Vercel.

---

## Arquitectura y Patrones de Diseño Aplicados

Para cumplir con estándares escalables y mantenibles, el proyecto desacopla completamente las reglas de negocio de la vista:

1. **Máquina de Estados Finitos (`orderStateMachine.ts`):**
   Controla el ciclo de vida estricto de cada artículo del pedido mediante transiciones validadas que impiden estados inconsistentes.
2. **Gestión de Estado Centralizada e Inmutable (`useOrderStore.ts`):**
   Implementación con **Zustand** que aísla cada cliente en espacios de trabajo independientes, sincroniza contadores globales en tiempo real y mantiene un historial de instantáneas (*snapshots*) para revertir errores operativos con un clic.
3. **Patrón Agregador (`shoppingAggregator.ts`):**
   Consolida automáticamente los productos marcados como `TO_PURCHASE` a través de múltiples pedidos activos, agrupando cantidades totales a conseguir con distribuidores sin perder la trazabilidad por cliente.
4. **Arquitectura Preparada para Integración REST:**
   La capa de acciones del store (`StoreActionResult`) y el tipado de contratos de dominio están estructurados de forma asíncrona/desacoplada, listos para conectar servicios externos o APIs REST mediante `fetch` / `Axios` sin refactorizar los componentes UI.

---

## Funcionalidades Principales

* **Espacios de Trabajo Aislados por Cliente:** Pestañas independientes con **indicador tipo semáforo dinámico** (Rojo: faltan productos, Ámbar: en mesa/repaso pendiente, Verde: 100% embalado y listo).
* **Filtro Anti-Errores (Auditoría Física en Mesa):** Bloquea la verificación y el embalaje de un producto si el conteo físico en mesa (`actualQtyOnTable`) no coincide exactamente con la cantidad solicitada en la boleta (`expectedQty`).
* **Lista Consolidada de Compras a Terceros:** Vista unificada de reposición con etiquetas por cliente y retorno directo a mesa al conseguir la mercadería.
* **Gestión de Embalaje Multi-Caja y Cierre con PDF:** Asignación de ítems verificados a `Caja 1`, `Caja 2`, etc., cálculo automático de saldos (`Total`, `A cuenta`, `Saldo pendiente`) y generación instantánea de boleta/proforma descargable en **PDF**.
* **Prevención de Pérdida de Datos:** Hook personalizado (`usePreventAccidentalClose`) que alerta antes de cerrar pestañas con trabajo activo, modales de confirmación obligatoria en acciones destructivas y exportación/importación de respaldos en **JSON**.

---

## Accesibilidad, Semántica y Rendimiento

* **Accesibilidad Visual en Móvil:** Tipografía escalada, cifras tabulares (`tabular-nums`) para importes y cantidades, contraste elevado y botones táctiles acompañados siempre de **ícono + etiqueta descriptiva**.
* **Optimización de Renderizado:** Selectores atómicos en Zustand para evitar re-renderizados innecesarios entre pestañas de clientes y memoización de cálculos financieros y listas agregadas.
* **Adaptabilidad Cross-Device:** Diseño fluido verificado en resoluciones móviles estrechas, tablets y monitores de escritorio.

---

## Estructura del Proyecto

```text
src/
├── components/          # Componentes UI modulares 
├── domain/              # Lógica pura de negocio, tipos TypeScript, FSM y agregador de compras
├── hooks/               # Hooks personalizados (prevención de cierre accidental)
├── store/               # Store global con Zustand, persistencia y respaldo JSON
└── utils/               # Utilidades puras (generación de boletas PDF con jsPDF)