Implementa una aplicación Kanban personal avanzada completa en este repositorio vacío (`React + TypeScript + Vite + Tailwind CSS`).

## Requisitos técnicos obligatorios
- Stack: React, TypeScript estricto, Vite, Tailwind CSS, `lucide-react`, `zustand` (con middleware `persist` en `localStorage` y `schemaVersion` + migraciones), `zod` (validación
  de esquemas e importar/exportar JSON), y renderizado Markdown seguro para descripciones (ej. `react-markdown`).
- Drag & Drop: **HTML5 Drag & Drop nativo** (NO instales `@dnd-kit` ni otra librería externa de DnD). Debe permitir:
  - Reordenar tarjetas dentro de una misma columna.
  - Mover tarjetas entre columnas con indicadores visuales claros (`drop line` / resaltado de zona).
  - Reordenar columnas.
- Testing: `vitest` + `@testing-library/react` + `@testing-library/jest-dom` + `jsdom`.

## Diseño visual y UX
- Idioma: **100% español**.
- Estética: minimalista y limpia estilo **Linear / Notion**.
- Tema: **modo oscuro por defecto** con toggle claro/oscuro persistente.
- Layout:
  - **Sidebar colapsable**: selector de tableros, botón "Nuevo tablero" (con selector de plantillas), acceso a "Archivo y Papelera", "Exportar / Importar JSON" y toggle de tema.
  - **Barra superior (Header)**: nombre del tablero editable inline, cambio de vista (**Tablero** / **Lista**), búsqueda en tiempo real, filtros (etiqueta, prioridad, vencimiento,
  subtareas) y botones Deshacer / Rehacer.
  - **Estado inicial**: 1 tablero de ejemplo precargado en español (con columnas, etiquetas, prioridades, fechas límite, subtareas y descripciones Markdown) que el usuario pueda
  editar o borrar.

## Modelo de datos (`src/types/kanban.ts` y `src/utils/schemas.ts`)
- `Board`: `id`, `name`, `description`, `columns[]`, `tags[]`, `cards[]`, `createdAt`, `updatedAt`.
- `Column`: `id`, `title`, `color`, `order`, `wipLimit: number | null`.
- `Card`: `id`, `columnId`, `order`, `title`, `description` (Markdown), `priority` (`'low' | 'medium' | 'high' | 'urgent'`), `tagIds[]`, `dueDate: string | null`, `subtasks[]` (`{
  id, title, completed }`), `archived: boolean`, `deletedAt: string | null`, `createdAt`, `updatedAt`.
- `Tag`: `id`, `name`, `color`.
- Plantillas al crear tablero: *Personal*, *Desarrollo de Software*, *Sprint Ágil*, *En blanco*.

## Funcionalidades obligatorarias
1. **Vista Tablero (`BoardView`)**:
   - Columnas personalizables: crear, renombrar, cambiar color, configurar límite WIP, reordenar (DnD nativo) y eliminar (con confirmación o movimiento de tarjetas).
   - Contador de tarjetas vs límite WIP (`N / WIP`) con aviso visual ámbar/rojo cuando se supere.
   - Creación **inline rápida** de tarjeta al final de cada columna.
2. **Vista Lista/Tabla (`ListView`)**:
   - Tabla ordenable y filtrable de tarjetas activas del tablero (título, columna, prioridad, etiquetas, fecha límite, progreso de subtareas) con edición rápida de columna y
   prioridad.
3. **Panel lateral / Drawer de tarjeta (`CardDrawer`)**:
   - Editar título, descripción Markdown con vista previa en vivo, prioridad, etiquetas, fecha límite y subtareas.
   - Archivar, desarchivar, enviar a papelera, restaurar y eliminar definitivamente.
   - Acciones extra: duplicar, copiar como Markdown al portapapeles, "mover a" (cambiar de columna), "Programar" (establecer fecha límite en el modal de fecha: hoy, mañana,
   3 días, 1 semana, fin de semana) y "Programar para más tarde" (quitar fecha límite).
4. **Etiquetas**: crear, editar y eliminar etiquetas del tablero (t.g. en un popover desde el header o el drawer), con selector de color.
5. **Atajos de teclado y navegación**:
   - `Ctrl+K` / `Cmd+K`: Command Palette / búsqueda rápida de tarjetas, tableros y acciones (cambiar vista, cambiar tema, nuevo tablero, exportar).
   - `Ctrl+Z` / `Ctrl+Shift+Z` (y `Cmd` en macOS): Deshacer / Rehacer cambios (mover, crear, editar, borrar, archivar, reordenar columnas) usando pilas `past`/`future` en el
   store (con límite razonable, ej. 50 pasos).
   - `Esc`: cerrar drawer, modal o command palette.
6. **Exportar / Importar JSON (`ImportExportModal`)**:
   - Exportar **tablero actual** o **backup completo** de todos los tableros.
   - Importar JSON validado estrictamente con **Zod**, mostrando errores legibles si el archivo es inválido, y permitiendo elegir entre **Reemplazar** o **Fusionar** (regenerando
   IDs en caso de colisión al fusionar).

## Estructura sugerida
```text
src/
├── components/
│   ├── board/          # BoardView, Column, CardItem, InlineCardForm
│   ├── list/           # ListView
│   ├── drawer/         # CardDrawer, MarkdownEditor, SubtaskList
│   ├── layout/         # Sidebar, TopBar, ThemeToggle
│   ├── modals/         # CommandPalette, BoardTemplateModal, ImportExportModal, ArchiveTrashModal
│   └── ui/             # Button, Badge, Modal, Input, Dropdown, Toast
├── data/               # seedBoard.ts, boardTemplates.ts
├── hooks/              # useKeyboardShortcuts.ts, useDragAndDrop.ts
├── store/              # useKanbanStore.ts (Zustand + persist + history)
├── types/              # kanban.ts
├── utils/              # schemas.ts (Zod), filters.ts, importExport.ts, ids.ts
├── App.tsx
└── main.tsx
```

## Forma de trabajo y criterio de cierre

1. Inicializa el proyecto con Vite + React + TS + Tailwind y las dependencias necesarias.
2. Implementa primero tipos, esquemas Zod, seed/plantillas y store Zustand con persistencia y Undo/Redo.
3. Implementa la UI completa (layout, tema, vista Tablero con DnD nativo + WIP, vista Lista, Drawer con Markdown y subtareas).
4. Implementa filtros, búsqueda, Command Palette (Ctrl+K), atajos de teclado y modales (plantillas, archivo/papelera, importar/exportar JSON).
5. Añade tests unitarios y de integración en Vitest + Testing Library para: store (CRUD, archivo/papelera, WIP, reordenamiento), Undo/Redo, filtros y validación/fusión/reemplazo de
   importación JSON.
6. Antes de terminar, ejecuta y asegúrate de que pasen sin errores:
    - `npx tsc --noEmit`
    - `npm test -- --run` (o `npx vitest run`)
    - `npm run build`
7. Al finalizar, entrega un resumen conciso de lo creado y cómo ejecutarlo (`npm run dev`).
