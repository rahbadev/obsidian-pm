import { setIcon } from '#platform'
import { type Task, t } from '@dotpm/core'
import { formatBadgeText, isIconName } from '#icons'
import { safeAsync } from '#dom'
import { KanbanCard, type CardFieldValue } from './KanbanCard'
import type { AvatarPerson } from '#primitives/AvatarStack'

/** What a column stands for: a status, a priority, a person, a tag... */
export interface KanbanColumnHead {
  id: string
  label: string
  color?: string
  icon?: string
}

export interface KanbanCardData {
  people: AvatarPerson[]
  task: Task
  priorityColor?: string
  descriptionPreview?: string
  descriptionLines?: number
  parentTitle?: string
  customValues?: Record<string, CardFieldValue>
  renderSource?: (parent: HTMLElement) => void
  loggedHours: number
  overdue: boolean
  showTagColors: boolean
}

export interface KanbanColumnProps {
  column: KanbanColumnHead
  /** What every card shows, in order. */
  fields: string[]
  cards: KanbanCardData[]
  onCardClick: (task: Task) => void
  onCardContextMenu: (task: Task, e: MouseEvent) => void
  onCardDragStart: (task: Task) => void
  onCardDragEnd: () => void
  onDrop: (taskId: string, columnId: string) => Promise<void>
  /** Adds a task with this column's value. Leave it out to hide the column's + button. */
  onQuickAdd?: (columnId: string, title: string) => void
}

export class KanbanColumn {
  el: HTMLElement

  constructor(parentEl: HTMLElement, props: KanbanColumnProps) {
    const col = parentEl.createDiv('pm-kanban-col')
    const { column } = props
    const color = column.color ?? 'var(--text-muted)'
    col.dataset.column = column.id
    this.el = col

    const header = col.createDiv('pm-kanban-col-header')
    header.style.setProperty('--col-color', color)

    const topBar = header.createDiv('pm-kanban-col-topbar')
    topBar.setCssStyles({ background: color })

    const titleRow = header.createDiv('pm-kanban-col-title-row')
    const badge = titleRow.createSpan({ cls: 'pm-kanban-col-badge' })
    if (column.icon && isIconName(column.icon)) {
      setIcon(badge.createSpan({ cls: 'pm-kanban-col-badge-icon' }), column.icon)
      badge.appendText(column.label)
    } else {
      badge.setText(formatBadgeText(column.icon ?? '', column.label))
    }
    badge.style.color = color

    const headerRight = titleRow.createDiv('pm-kanban-col-header-right')
    headerRight.createSpan({
      text: String(props.cards.length),
      cls: 'pm-kanban-col-count'
    })

    const cardsEl = col.createDiv('pm-kanban-cards')
    cardsEl.dataset.column = column.id

    if (props.onQuickAdd) {
      const addBtn = headerRight.createEl('button', {
        cls: 'pm-kanban-col-add',
        attr: { type: 'button', 'aria-label': t('projectView.addTask'), title: t('projectView.addTask') }
      })
      setIcon(addBtn, 'plus')
      addBtn.addEventListener('click', (e) => {
        e.stopPropagation()
        const open = cardsEl.querySelector<HTMLInputElement>('.pm-kanban-add-input')
        if (open) {
          open.focus()
          return
        }
        const row = cardsEl.createDiv('pm-kanban-add-row')
        cardsEl.prepend(row)
        const input = row.createEl('input', {
          type: 'text',
          cls: 'pm-kanban-add-input',
          attr: { placeholder: t('taskEditor.titlePlaceholder') }
        })
        input.addEventListener('keydown', (event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            row.remove()
          } else if (event.key === 'Enter') {
            event.preventDefault()
            const title = input.value.trim()
            if (!title) return
            input.value = ''
            props.onQuickAdd?.(column.id, title)
          }
        })
        input.addEventListener('blur', () => {
          if (!input.value.trim()) row.remove()
        })
        input.focus()
      })
    }

    for (const card of props.cards) {
      new KanbanCard(cardsEl, {
        fields: props.fields,
        task: card.task,
        people: card.people,
        priorityColor: card.priorityColor,
        descriptionPreview: card.descriptionPreview,
        descriptionLines: card.descriptionLines,
        parentTitle: card.parentTitle,
        customValues: card.customValues,
        renderSource: card.renderSource,
        loggedHours: card.loggedHours,
        overdue: card.overdue,
        showTagColors: card.showTagColors,
        onClick: () => props.onCardClick(card.task),
        onContextMenu: (e) => props.onCardContextMenu(card.task, e),
        onDragStart: () => props.onCardDragStart(card.task),
        onDragEnd: () => props.onCardDragEnd()
      })
    }

    cardsEl.addEventListener('dragover', (e) => {
      e.preventDefault()
      cardsEl.addClass('pm-kanban-drop-target')
      const afterEl = getDragAfterElement(cardsEl, e.clientY)
      const dragging = cardsEl.querySelector('.pm-kanban-card--dragging')
      if (dragging) {
        if (afterEl) {
          cardsEl.insertBefore(dragging, afterEl)
        } else {
          cardsEl.appendChild(dragging)
        }
      }
    })

    cardsEl.addEventListener('dragleave', () => {
      cardsEl.removeClass('pm-kanban-drop-target')
    })

    cardsEl.addEventListener(
      'drop',
      safeAsync(async (e: DragEvent) => {
        e.preventDefault()
        cardsEl.removeClass('pm-kanban-drop-target')
        const taskId = e.dataTransfer?.getData('text/plain') ?? ''
        if (!taskId) return
        await props.onDrop(taskId, column.id)
      })
    )
  }
}

function getDragAfterElement(container: HTMLElement, y: number): Element | null {
  const cards = Array.from(container.querySelectorAll('.pm-kanban-card:not(.pm-kanban-card--dragging)'))
  let closest: Element | null = null
  let closestOffset = Number.NEGATIVE_INFINITY
  for (const card of cards) {
    const box = card.getBoundingClientRect()
    const offset = y - box.top - box.height / 2
    if (offset < 0 && offset > closestOffset) {
      closestOffset = offset
      closest = card
    }
  }
  return closest
}
