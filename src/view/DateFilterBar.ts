import { t } from '../i18n'

export type DateFilterMode = 'month' | 'day' | 'range'

export interface DateFilterBarOptions {
  container: HTMLElement
  mode: DateFilterMode
  dateFrom: string | null
  dateTo: string | null
  defaultFrom: string
  defaultTo: string
  onModeChange: (mode: DateFilterMode) => void
  onApply: (mode: DateFilterMode, dateFrom: string | null, dateTo: string | null) => void
  extraRightEl?: (row: HTMLElement) => void
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function isValidDateStr(s: string): boolean {
  if (!DATE_RE.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

function todayStr(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function openCalendarPopover(
  anchor: HTMLElement,
  initialDate: string,
  onConfirm: (pickedDate: string) => void,
): void {
  document.querySelectorAll('.pw-cal-popover').forEach(el => el.remove())

  let selected = isValidDateStr(initialDate) ? initialDate : todayStr()
  let viewYear = Number(selected.slice(0, 4))
  let viewMonth = Number(selected.slice(5, 7))

  const pop = document.body.createDiv('pw-cal-popover')

  const positionPopover = () => {
    const rect = anchor.getBoundingClientRect()
    const popW = 248
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - popW - 8)
    const spaceBelow = window.innerHeight - rect.bottom
    if (spaceBelow >= 280) {
      pop.style.top = `${rect.bottom + 4}px`
    } else {
      pop.style.top = `${Math.max(8, rect.top - 284)}px`
    }
    pop.style.left = `${left}px`
  }

  const renderCal = () => {
    pop.empty()
    const hdr = pop.createDiv('pw-cal-header')
    const prevBtn = hdr.createEl('button', { cls: 'pw-cal-nav', text: '‹', type: 'button' })
    hdr.createEl('span', {
      cls: 'pw-cal-title',
      text: `${viewYear}-${String(viewMonth).padStart(2, '0')}`,
    })
    const nextBtn = hdr.createEl('button', { cls: 'pw-cal-nav', text: '›', type: 'button' })

    prevBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      viewMonth -= 1
      if (viewMonth < 1) { viewMonth = 12; viewYear -= 1 }
      renderCal()
    })
    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      viewMonth += 1
      if (viewMonth > 12) { viewMonth = 1; viewYear += 1 }
      renderCal()
    })

    const weekdays = pop.createDiv('pw-cal-weekdays')
    for (const wd of ['一', '二', '三', '四', '五', '六', '日']) {
      weekdays.createSpan({ text: wd })
    }

    const grid = pop.createDiv('pw-cal-grid')
    const firstDow = (new Date(viewYear, viewMonth - 1, 1).getDay() + 6) % 7
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate()

    for (let i = 0; i < firstDow; i++) {
      grid.createDiv('pw-cal-cell is-empty')
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${viewYear}-${String(viewMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      const cell = grid.createEl('button', {
        cls: 'pw-cal-cell' + (dateStr === selected ? ' is-selected' : ''),
        text: String(d),
        type: 'button',
      })
      cell.addEventListener('click', (e) => {
        e.stopPropagation()
        selected = dateStr
        renderCal()
      })
    }

    const footer = pop.createDiv('pw-cal-footer')
    const cancelBtn = footer.createEl('button', { cls: 'pw-cal-cancel', text: t('ui.cancel'), type: 'button' })
    const okBtn = footer.createEl('button', { cls: 'pw-cal-confirm', text: t('detail.dateApply'), type: 'button' })

    cancelBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      cleanup()
    })
    okBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      cleanup()
      onConfirm(selected)
    })
  }

  const onOutsideClick = (e: MouseEvent) => {
    if (!pop.contains(e.target as Node) && e.target !== anchor) {
      cleanup()
    }
  }

  const cleanup = () => {
    document.removeEventListener('click', onOutsideClick, true)
    pop.remove()
  }

  renderCal()
  positionPopover()
  setTimeout(() => document.addEventListener('click', onOutsideClick, true), 0)
}

export function renderDateFilterBar(opts: DateFilterBarOptions): HTMLElement {
  const row = opts.container.createDiv('pw-detail-date-row')

  const modeSwitch = row.createDiv('pw-date-mode-switch')
  const modes: { id: DateFilterMode; label: string; testid: string }[] = [
    { id: 'month', label: t('detail.dateModeMonth'), testid: 'date-mode-month' },
    { id: 'day',   label: t('detail.dateModeDay'),   testid: 'date-mode-day' },
    { id: 'range', label: t('detail.dateModeRange'), testid: 'date-mode-range' },
  ]
  for (const m of modes) {
    const btn = modeSwitch.createEl('button', {
      cls: 'pw-date-mode-btn' + (opts.mode === m.id ? ' is-active' : ''),
      text: m.label,
      type: 'button',
    })
    btn.dataset['testid'] = m.testid
    btn.addEventListener('click', () => {
      if (opts.mode !== m.id) opts.onModeChange(m.id)
    })
  }

  if (opts.mode === 'day') {
    let draftDay = opts.dateFrom ?? opts.defaultFrom
    const wrap = row.createDiv('pw-date-input-wrap')
    const input = wrap.createEl('input', { cls: 'pw-date-text-input' })
    input.type = 'text'
    input.placeholder = '2026-01-01'
    input.value = draftDay
    input.dataset['testid'] = 'date-input-day'
    input.addEventListener('input', () => { draftDay = input.value.trim() })

    const calBtn = wrap.createEl('button', {
      cls: 'pw-cal-btn',
      text: '📅',
      type: 'button',
      attr: { 'aria-label': t('detail.pickDate') },
    })
    calBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      openCalendarPopover(calBtn, draftDay, (picked) => {
        draftDay = picked
        input.value = picked
        opts.onApply('day', picked, picked)
      })
    })

    const applyDay = () => {
      if (isValidDateStr(draftDay)) {
        opts.onApply('day', draftDay, draftDay)
      }
    }
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') applyDay()
    })
    const applyBtn = row.createEl('button', {
      cls: 'pw-action-btn pw-apply-btn',
      text: t('detail.dateApply'),
      type: 'button',
    })
    applyBtn.dataset['testid'] = 'date-apply-btn'
    applyBtn.addEventListener('click', applyDay)
  } else if (opts.mode === 'range') {
    let draftFrom = opts.dateFrom ?? opts.defaultFrom
    let draftTo = opts.dateTo ?? opts.defaultTo

    const fromWrap = row.createDiv('pw-date-input-wrap')
    const fromInput = fromWrap.createEl('input', { cls: 'pw-date-text-input' })
    fromInput.type = 'text'
    fromInput.placeholder = '2026-01-01'
    fromInput.value = draftFrom
    fromInput.dataset['testid'] = 'date-input-from'
    fromInput.addEventListener('input', () => { draftFrom = fromInput.value.trim() })

    const fromCalBtn = fromWrap.createEl('button', {
      cls: 'pw-cal-btn',
      text: '📅',
      type: 'button',
      attr: { 'aria-label': t('detail.pickDate') },
    })
    fromCalBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      openCalendarPopover(fromCalBtn, draftFrom, (picked) => {
        draftFrom = picked
        fromInput.value = picked
        if (isValidDateStr(draftTo)) {
          opts.onApply('range', draftFrom, draftTo)
        }
      })
    })

    row.createEl('span', { text: '─', cls: 'pw-date-sep' })

    const toWrap = row.createDiv('pw-date-input-wrap')
    const toInput = toWrap.createEl('input', { cls: 'pw-date-text-input' })
    toInput.type = 'text'
    toInput.placeholder = '2026-01-01'
    toInput.value = draftTo
    toInput.dataset['testid'] = 'date-input-to'
    toInput.addEventListener('input', () => { draftTo = toInput.value.trim() })

    const toCalBtn = toWrap.createEl('button', {
      cls: 'pw-cal-btn',
      text: '📅',
      type: 'button',
      attr: { 'aria-label': t('detail.pickDate') },
    })
    toCalBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      openCalendarPopover(toCalBtn, draftTo, (picked) => {
        draftTo = picked
        toInput.value = picked
        if (isValidDateStr(draftFrom)) {
          opts.onApply('range', draftFrom, draftTo)
        }
      })
    })

    const applyRange = () => {
      const f = isValidDateStr(draftFrom) ? draftFrom : null
      const tVal = isValidDateStr(draftTo) ? draftTo : null
      if (f || tVal) {
        opts.onApply('range', f, tVal)
      }
    }
    fromInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') applyRange() })
    toInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') applyRange() })

    const applyBtn = row.createEl('button', {
      cls: 'pw-action-btn pw-apply-btn',
      text: t('detail.dateApply'),
      type: 'button',
    })
    applyBtn.dataset['testid'] = 'date-apply-btn'
    applyBtn.addEventListener('click', applyRange)
  }

  opts.extraRightEl?.(row)
  return row
}
