# Kanban Personal

Aplicación Kanban personal construida con **React + TypeScript + Vite + Tailwind CSS**. El estado se guarda en el navegador (`localStorage`), así que tus tableros siguen ahí al volver.

## Ejecutar

```bash
npm install
npm run dev
```

Abre la dirección que muestra Vite (normalmente `http://localhost:5173`).

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Comprueba tipos y genera `dist/` |
| `npm run preview` | Sirve la versión compilada |
| `npm test` | Ejecuta los tests una vez |
| `npm run test:watch` | Tests en modo vigilancia |
| `npm run typecheck` | Solo comprueba tipos (`tsc --noEmit`) |

## Atajos de teclado

| Atajo | Acción |
| --- | --- |
| `Ctrl+K` / `Cmd+K` | Paleta de comandos: busca tarjetas y tableros, cambia de vista o de tema, crea un tablero… |
| `N` | Nueva tarjeta en la primera columna; abre el título seleccionado para escribir directamente |
| `Ctrl+Z` / `Cmd+Z` | Deshacer |
| `Ctrl+Shift+Z`, `Ctrl+Y` / `Cmd+Shift+Z` | Rehacer |
| `Esc` | Cierra el panel, modal o popover que esté abierto |
| `Enter` | Crea la tarjeta o subtarea que estás escribiendo |

Los atajos de una sola tecla (`N`) y Deshacer / Rehacer no actúan mientras escribes en un campo de texto: ahí los gestiona el propio campo.

## Qué incluye

- **Tableros**: crea tableros desde cuatro plantillas (*Personal*, *Desarrollo de Software*, *Sprint Ágil*, *En blanco*) y renómbralos desde la barra superior.
- **Vista Tablero**: arrastra tarjetas y columnas (Drag & Drop nativo del navegador), crea tarjetas al final de cada columna y define un **límite WIP** por columna, con aviso en ámbar al alcanzarlo y en rojo al superarlo.
- **Vista Lista**: tabla ordenable con edición rápida de columna y prioridad.
- **Panel de tarjeta**: título, descripción en Markdown con vista previa, prioridad, etiquetas, fecha límite, subtareas, archivar, papelera, restaurar, duplicar y copiar como Markdown.
- **Búsqueda y filtros**: por texto, etiqueta, prioridad, vencimiento y subtareas.
- **Archivo y Papelera**: recupera tarjetas archivadas o eliminadas, o vacía la papelera.
- **Exportar / Importar JSON**: guarda el tablero actual o todos tus tableros, e impórtalos reemplazando o fusionando.
- **Historial**: hasta 50 pasos de deshacer y rehacer por sesión.
- **Tema**: oscuro por defecto, con cambio a claro.

## Dónde está el código

```text
src/
├── components/
│   ├── board/     # BoardView, Column, CardItem, InlineCardForm
│   ├── list/      # ListView
│   ├── drawer/    # CardDrawer, MarkdownEditor, SubtaskList
│   ├── layout/    # Sidebar, TopBar, FilterPopover
│   ├── modals/    # CommandPalette, plantillas, importar/exportar, archivo y papelera, etiquetas
│   └── ui/        # Button, Modal, Popover, Dropdown, Input, Toast…
├── data/          # plantillas de tablero y tablero de ejemplo
├── hooks/         # useKeyboardShortcuts, useDragAndDrop, useDebouncedSave
├── store/         # useKanbanStore (Zustand + persist + historial) y migraciones
├── test/          # configuración y datos de prueba
├── types/         # modelo de datos
└── utils/         # esquemas Zod, filtros, importar/exportar, colores
```

## Guardado y migraciones

Los datos se guardan en `localStorage` bajo la clave `kanban-personal`, junto con un número de versión de esquema. Para cambiar el modelo de datos, sube `SCHEMA_VERSION` en `src/store/migrations.ts` y añade allí la migración correspondiente.

Los archivos importados se validan con Zod antes de aplicarlos. Si el archivo no es válido, la aplicación muestra qué campo falla y por qué, y no modifica nada.
