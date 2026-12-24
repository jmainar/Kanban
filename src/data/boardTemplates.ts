import type { Board, ColumnColor, Priority, TagColor } from '../types/kanban'
import { createCard } from './cardFactory'
import { isoDatePlusDays, newId } from '../utils/ids'

export interface TemplateColumn {
  title: string
  color: ColumnColor
  wipLimit?: number | null
}

export interface TemplateTag {
  name: string
  color: TagColor
}

export interface TemplateCard {
  column: number
  title: string
  priority?: Priority
  tags?: string[]
  dueInDays?: number | null
  subtasks?: { title: string; completed?: boolean }[]
  description?: string
}

export interface BoardTemplate {
  id: 'personal' | 'software' | 'sprint' | 'blank'
  name: string
  description: string
  columns: TemplateColumn[]
  tags: TemplateTag[]
  cards: TemplateCard[]
}

const plantillaDescripcion = (objetivo: string, pasos: string[], nota: string) => {
  const lista = pasos.map((paso) => `- ${paso}`).join('\n')
  return `## Objetivo\n\n${objetivo}\n\n## Pasos\n\n${lista}\n\n> ${nota}\n`
}

export const BOARD_TEMPLATES: BoardTemplate[] = [
  {
    id: 'personal',
    name: 'Personal',
    description: 'Para organizar tu día a día: recados, hogar, salud y aficiones.',
    columns: [
      { title: 'Por hacer', color: 'slate' },
      { title: 'Haciendo', color: 'blue', wipLimit: 3 },
      { title: 'Hecho', color: 'green' },
    ],
    tags: [
      { name: 'Hogar', color: 'green' },
      { name: 'Recados', color: 'amber' },
      { name: 'Salud', color: 'red' },
      { name: 'Aficiones', color: 'violet' },
    ],
    cards: [
      {
        column: 0,
        title: 'Hacer una lista de la compra semanal',
        priority: 'medium',
        tags: ['Recados'],
        dueInDays: 2,
        subtasks: [
          { title: 'Revisar la despensa', completed: true },
          { title: 'Añadir lo que falta' },
        ],
        description: plantillaDescripcion(
          'Comprar solo lo necesario para la semana y evitar desperdicios.',
          ['Revisar la despensa y la nevera', 'Anotar las comidas de la semana', 'Ir al mercado el sábado'],
          'Consejo: haz la compra después de comer, comprarás menos caprichos.',
        ),
      },
      {
        column: 0,
        title: 'Reservar la revisión dental',
        priority: 'high',
        tags: ['Salud'],
        dueInDays: 7,
      },
      {
        column: 1,
        title: 'Empezar a correr tres veces por semana',
        priority: 'low',
        tags: ['Salud'],
        subtasks: [{ title: 'Comprar zapatillas', completed: true }, { title: 'Planificar la primera semana' }],
      },
    ],
  },
  {
    id: 'software',
    name: 'Desarrollo de Software',
    description: 'Flujo clásico de producto: backlog, desarrollo, revisión y listo para publicar.',
    columns: [
      { title: 'Backlog', color: 'slate' },
      { title: 'En desarrollo', color: 'blue', wipLimit: 2 },
      { title: 'En revisión', color: 'violet' },
      { title: 'Listo para publicar', color: 'green' },
    ],
    tags: [
      { name: 'Frontend', color: 'teal' },
      { name: 'Backend', color: 'blue' },
      { name: 'Bug', color: 'red' },
      { name: 'Mejora', color: 'green' },
    ],
    cards: [
      {
        column: 0,
        title: 'Añadir modo oscuro a la configuración',
        priority: 'medium',
        tags: ['Frontend', 'Mejora'],
      },
      {
        column: 0,
        title: 'Error al iniciar sesión con caracteres acentuados',
        priority: 'urgent',
        tags: ['Bug', 'Backend'],
        dueInDays: 1,
      },
      {
        column: 1,
        title: 'Refactorizar el módulo de autenticación',
        priority: 'high',
        tags: ['Backend'],
        subtasks: [
          { title: 'Añadir pruebas al flujo actual', completed: true },
          { title: 'Separar la lógica de tokens' },
          { title: 'Actualizar la documentación' },
        ],
        description: [
          '## Contexto',
          '',
          'El módulo mezcla `validación`, `sesiones` y `tokens` en un único archivo.',
          '',
          '## Criterios de aceptación',
          '',
          '- [x] Cobertura de pruebas antes de tocar el código',
          '- [ ] Todos los tests existentes en verde',
          '- [ ] Sin cambios en la API pública',
          '',
          '```ts',
          "const session = await createSession(user.id, { expiresIn: '7d' })",
          '```',
        ].join('\n'),
      },
    ],
  },
  {
    id: 'sprint',
    name: 'Sprint Ágil',
    description: 'Para equipos: historias, trabajo en curso, revisión, QA y terminado, con límites WIP.',
    columns: [
      { title: 'Historias', color: 'slate' },
      { title: 'En curso', color: 'blue', wipLimit: 3 },
      { title: 'En revisión', color: 'violet', wipLimit: 2 },
      { title: 'QA', color: 'amber', wipLimit: 2 },
      { title: 'Terminado', color: 'green' },
    ],
    tags: [
      { name: 'Producto', color: 'blue' },
      { name: 'Diseño', color: 'pink' },
      { name: 'Datos', color: 'teal' },
      { name: 'Deuda técnica', color: 'orange' },
    ],
    cards: [
      {
        column: 0,
        title: 'Como usuaria quiero filtrar mis pedidos por fecha',
        priority: 'high',
        tags: ['Producto'],
        subtasks: [{ title: 'Definir criterios de aceptación', completed: true }],
        description:
          '## Historia de usuaria\n\n**Como** usuaria registrada\n**Quiero** filtrar mis pedidos por fecha\n**Para** encontrar rápidamente un pedido anterior.\n\n### Criterios de aceptación\n- Se puede elegir un rango de fechas.\n- El filtro se recuerda en la sesión.',
      },
      {
        column: 1,
        title: 'Diseñar el nuevo panel de métricas',
        priority: 'medium',
        tags: ['Diseño'],
        dueInDays: 4,
        subtasks: [{ title: 'Bocetos en baja fidelidad', completed: true }, { title: 'Propuesta visual' }],
      },
      {
        column: 3,
        title: 'Validar el envío de notificaciones por correo',
        priority: 'high',
        tags: ['Producto'],
        dueInDays: 2,
      },
    ],
  },
  {
    id: 'blank',
    name: 'En blanco',
    description: 'Un tablero vacío con una sola columna para empezar desde cero.',
    columns: [{ title: 'Por hacer', color: 'slate' }],
    tags: [],
    cards: [],
  },
]

export function isTemplateId(value: string): value is BoardTemplate['id'] {
  return BOARD_TEMPLATES.some((template) => template.id === value)
}

/** Genera un tablero real a partir de una plantilla, con identificadores nuevos. */
export function instantiateTemplate(templateId: BoardTemplate['id'], name: string): Board {
  const template = BOARD_TEMPLATES.find((t) => t.id === templateId) ?? BOARD_TEMPLATES[3]
  const now = new Date().toISOString()
  const columnIds: string[] = []
  const tagIds = new Map<string, string>()

  const columns = template.columns.map((column, index) => {
    const id = newId('col')
    columnIds.push(id)
    return { id, title: column.title, color: column.color, order: index, wipLimit: column.wipLimit ?? null }
  })

  const tags = template.tags.map((tag) => {
    const id = newId('tag')
    tagIds.set(tag.name, id)
    return { id, name: tag.name, color: tag.color }
  })

  const perColumn = new Map<string, number>()
  const cards = template.cards.map((card) => {
    const columnId = columnIds[card.column] ?? columnIds[0]
    const order = perColumn.get(columnId) ?? 0
    perColumn.set(columnId, order + 1)
    return createCard({
      columnId,
      order,
      title: card.title,
      priority: card.priority,
      tagIds: (card.tags ?? []).map((tag) => tagIds.get(tag) ?? ''),
      dueDate: card.dueInDays === null || card.dueInDays === undefined ? null : isoDatePlusDays(card.dueInDays),
      subtasks: card.subtasks,
      description: card.description,
    })
  })

  return {
    id: newId('board'),
    name: name.trim() || template.name,
    description: template.description,
    columns,
    tags,
    cards,
    createdAt: now,
    updatedAt: now,
  }
}

/** Tablero de ejemplo que se carga la primera vez que se abre la aplicación. */
export function createSeedBoard(): Board {
  const board = instantiateTemplate('blank', 'Puesta en marcha')
  const columns: Board['columns'] = [
    { id: newId('col'), title: 'Pendientes', color: 'slate', order: 0, wipLimit: null },
    { id: newId('col'), title: 'En curso', color: 'blue', order: 1, wipLimit: 3 },
    { id: newId('col'), title: 'En revisión', color: 'violet', order: 2, wipLimit: null },
    { id: newId('col'), title: 'Hecho', color: 'green', order: 3, wipLimit: null },
  ]
  const tags: Board['tags'] = [
    { id: newId('tag'), name: 'Hogar', color: 'green' },
    { id: newId('tag'), name: 'Trabajo', color: 'blue' },
    { id: newId('tag'), name: 'Salud', color: 'red' },
    { id: newId('tag'), name: 'Finanzas', color: 'amber' },
    { id: newId('tag'), name: 'Aprendizaje', color: 'violet' },
  ]
  const [hogar, trabajo, salud, finanzas, aprendizaje] = tags.map((t) => t.id)
  const [pendientes, enCurso, enRevision, hecho] = columns.map((c) => c.id)

  const cards = [
    createCard({
      columnId: pendientes,
      title: 'Planificar las vacaciones de verano',
      priority: 'medium',
      tagIds: [hogar],
      dueDate: isoDatePlusDays(14),
      subtasks: [
        { title: 'Elegir destino', completed: true },
        { title: 'Comparar vuelos y alojamiento' },
        { title: 'Pedir las vacaciones en el trabajo' },
      ],
      description: [
        '## Objetivo',
        '',
        'Tener el viaje **reservado** antes de finales de mes.',
        '',
        '## Checklist',
        '',
        '- [x] Elegir destino',
        '- [ ] Comparar vuelos y alojamiento',
        '- [ ] Pedir las vacaciones',
        '',
        '> Mirar la opción de *tren* en lugar de avión: sale casi igual y contamina menos.',
      ].join('\n'),
    }),
    createCard({
      columnId: pendientes,
      title: 'Declaración trimestral de impuestos',
      priority: 'high',
      tagIds: [finanzas, trabajo],
      dueDate: isoDatePlusDays(5),
      subtasks: [{ title: 'Reunir las facturas' }],
      description: 'Presentar la declaración en la **sede electrónica** antes del día 20.\n\n1. Descargar el resumen de ingresos\n2. Revisar las deducciones\n3. Presentar el modelo y guardar el justificante',
    }),
    createCard({
      columnId: pendientes,
      title: 'Renovar la suscripción del gimnasio',
      priority: 'low',
      tagIds: [salud],
    }),
    createCard({
      columnId: pendientes,
      title: 'Leer «Designing Data-Intensive Applications»',
      priority: 'low',
      tagIds: [aprendizaje],
      dueDate: isoDatePlusDays(30),
      subtasks: [
        { title: 'Capítulos 1–4', completed: true },
        { title: 'Capítulos 5–9' },
        { title: 'Capítulos 10–12' },
      ],
      description: '## Notas de lectura\n\n- Capítulo 3: *storage and retrieval* — árboles LSM vs. B-tree.\n- Capítulo 5: réplicas y consistencia eventual.\n\n`Idea para probar`: usar una cola de eventos para sincronizar el estado del tablero.',
    }),
    createCard({
      columnId: enCurso,
      title: 'Migrar la web a la nueva versión del framework',
      priority: 'high',
      tagIds: [trabajo],
      dueDate: isoDatePlusDays(7),
      subtasks: [
        { title: 'Actualizar dependencias', completed: true },
        { title: 'Adaptar el enrutado', completed: true },
        { title: 'Revisar componentes obsoletos' },
        { title: 'Repasar las pruebas' },
        { title: 'Publicar en producción' },
      ],
      description: [
        '## Contexto',
        '',
        'La versión actual dejará de recibir soporte en dos meses.',
        '',
        '## Plan',
        '',
        '- [x] Actualizar dependencias',
        '- [x] Adaptar el enrutado',
        '- [ ] Revisar componentes obsoletos',
        '- [ ] Repasar las pruebas',
        '- [ ] Publicar en producción',
      ].join('\n'),
    }),
    createCard({
      columnId: enCurso,
      title: 'Diseñar el prototipo de la aplicación Kanban',
      priority: 'medium',
      tagIds: [trabajo],
      dueDate: isoDatePlusDays(3),
      subtasks: [
        { title: 'Bocetos de la vista tablero', completed: true },
        { title: 'Bocetos de la vista lista' },
      ],
    }),
    createCard({
      columnId: enCurso,
      title: 'Curso de fotografía: práctica de retrato',
      priority: 'low',
      tagIds: [aprendizaje],
      dueDate: isoDatePlusDays(10),
    }),
    createCard({
      columnId: enRevision,
      title: 'Informe trimestral de gastos',
      priority: 'high',
      tagIds: [finanzas],
      dueDate: isoDatePlusDays(0),
      description: 'Esperando la **revisión de dirección**.\n\nPendiente de confirmar la partida de *viajes*.',
    }),
    createCard({
      columnId: enRevision,
      title: 'Presentación para el equipo',
      priority: 'medium',
      tagIds: [trabajo],
      dueDate: isoDatePlusDays(-2),
      subtasks: [{ title: 'Preparar las diapositivas', completed: true }, { title: 'Ensayar la presentación' }],
    }),
    createCard({
      columnId: hecho,
      title: 'Configurar el respaldo automático del portátil',
      priority: 'medium',
      tagIds: [trabajo, hogar],
      dueDate: isoDatePlusDays(-4),
      subtasks: [{ title: 'Elegir el servicio de copia', completed: true }, { title: 'Programar la copia nocturna', completed: true }],
    }),
    createCard({
      columnId: hecho,
      title: 'Pintar la sala de estar',
      priority: 'low',
      tagIds: [hogar],
      subtasks: [
        { title: 'Elegir el color', completed: true },
        { title: 'Comprar la pintura', completed: true },
        { title: 'Pintar', completed: true },
      ],
    }),
  ]

  return {
    ...board,
    name: 'Mi tablero',
    description: 'Un tablero de ejemplo para empezar. Edita, mueve o borra lo que quieras.',
    columns,
    tags,
    cards,
  }
}
