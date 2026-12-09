import { Events, ItemView, WorkspaceLeaf } from 'obsidian'
import { WalletFile } from '../io/WalletFile'
import { t, formatMonthLabel, formatYearMonth } from '../i18n'
import { currentYearMonth } from '../utils'
import { createMetric, renderCard } from './components'
import { TransactionType } from '../types'
import { DETAIL_VIEW_TYPE } from './DetailView'
import { renderSharedHeader } from './SharedHeader'
import { DateFilterMode, renderDateFilterBar } from './DateFilterBar'
import { buildFullDate, resolveTargetMonths } from './detailDateRange'
import { Chart } from 'chart.js'
import { MonthData, drawIncExpChart, drawPie, getMonthRangeEndingAt } from './charts'

export const DASHBOARD_VIEW_TYPE = 'penny-wallet-dashboard'

export class DashboardView extends ItemView {
  private walletFile: WalletFile
  private currentYearMonth: string
  private dateFilterMode: DateFilterMode = 'month'
  private filterDateFrom: string | null = null
  private filterDateTo: string | null = null
  private charts: Chart[] = []

  private clearCharts() {
    this.charts.forEach(c => c.destroy())
    this.charts = []
  }

  constructor(leaf: WorkspaceLeaf, walletFile: WalletFile) {
    super(leaf)
    this.walletFile = walletFile
    this.currentYearMonth = currentYearMonth()
  }

  getViewType() { return DASHBOARD_VIEW_TYPE }
  getDisplayText() { return t('dashboard.title') }
  getIcon() { return 'wallet' }

  async onOpen() {
    this.registerEvent(
      (this.app.workspace as Events).on('penny-wallet:refresh', () => { void this.render() })
    )
    this.registerEvent(
      (this.app.workspace as Events).on('css-change', () => { void this.render() })
    )
    this.registerEvent(
      this.app.workspace.on('active-leaf-change', (leaf) => {
        if (leaf === this.leaf) {
          this.charts.forEach(c => c.resize())
        }
      })
    )
    await this.render()
  }

  onClose(): Promise<void> {
    this.clearCharts()
    this.contentEl.empty()
    return Promise.resolve()
  }

  private getMonthDateDefaults(): { from: string; to: string } {
    const [y, m] = this.currentYearMonth.split('-').map(Number)
    const last = new Date(y, m, 0).getDate()
    return {
      from: `${this.currentYearMonth}-01`,
      to: `${this.currentYearMonth}-${String(last).padStart(2, '0')}`,
    }
  }

  async render() {
    const { contentEl } = this
    this.clearCharts()
    contentEl.empty()
    contentEl.addClass('pw-dashboard')

    const anchorYm = this.dateFilterMode === 'month'
      ? this.currentYearMonth
      : (this.filterDateTo ?? this.filterDateFrom ?? `${this.currentYearMonth}-01`).slice(0, 7)
    const months = getMonthRangeEndingAt(anchorYm, 6)

    const targetMonths = this.dateFilterMode === 'month'
      ? [this.currentYearMonth]
      : resolveTargetMonths(
          this.walletFile.getAllYearMonths(),
          this.currentYearMonth,
          this.filterDateFrom,
          this.filterDateTo,
        )

    const [monthTxLists, summaries, netTimeline] = await Promise.all([
      Promise.all(targetMonths.map(ym => this.walletFile.readMonth(ym))),
      this.walletFile.getMonthSummaries(months),
      this.walletFile.getNetAssetTimeline(months),
    ])

    const transactions = targetMonths.flatMap((ym, idx) =>
      monthTxLists[idx].filter(tx => {
        if (this.dateFilterMode === 'month') return true
        const fullDate = buildFullDate(ym, tx.date)
        if (this.filterDateFrom && fullDate < this.filterDateFrom) return false
        if (this.filterDateTo && fullDate > this.filterDateTo) return false
        return true
      }),
    )

    renderSharedHeader(contentEl, {
      view: this,
      walletFile: this.walletFile,
      activeView: 'dashboard',
      yearMonth: this.dateFilterMode === 'month' ? this.currentYearMonth : null,
      onMonthChange: (ym) => {
        this.currentYearMonth = ym
        this.filterDateFrom = null
        this.filterDateTo = null
        void this.render()
      },
    })

    const defaults = this.getMonthDateDefaults()
    const filterWrap = contentEl.createDiv('pw-dash-filter-wrap')
    renderDateFilterBar({
      container: filterWrap,
      mode: this.dateFilterMode,
      dateFrom: this.filterDateFrom,
      dateTo: this.filterDateTo,
      defaultFrom: defaults.from,
      defaultTo: defaults.to,
      onModeChange: (nextMode) => {
        this.dateFilterMode = nextMode
        if (nextMode === 'month') {
          this.filterDateFrom = null
          this.filterDateTo = null
        } else if (nextMode === 'day') {
          const day = this.filterDateFrom ?? defaults.from
          this.filterDateFrom = day
          this.filterDateTo = day
        } else {
          this.filterDateFrom = this.filterDateFrom ?? defaults.from
          this.filterDateTo = this.filterDateTo ?? defaults.to
        }
        void this.render()
      },
      onApply: (mode, from, to) => {
        this.dateFilterMode = mode
        this.filterDateFrom = from
        this.filterDateTo = to
        void this.render()
      },
    })

    const dp = this.walletFile.getConfig().decimalPlaces ?? 0

    // ── Monthly metrics ──────────────────────────────────────────────────────
    let monthIncome = 0, monthExpense = 0
    for (const tx of transactions) {
      if (tx.type === 'income') monthIncome += tx.amount
      if (tx.type === 'expense') monthExpense += tx.amount
    }
    const monthBalance = monthIncome - monthExpense

    const metricsEl = contentEl.createDiv('pw-metrics')
    createMetric(metricsEl, t('dash.income'),  monthIncome,  'income',  { dp })
    createMetric(metricsEl, t('dash.expense'), monthExpense, 'expense', { dp })
    createMetric(metricsEl, t('dash.balance'), monthBalance,
      monthBalance >= 0 ? 'positive' : 'negative',
      { dp, hero: true },
    )

    // ── 6-month bar chart ────────────────────────────────────────────────────
    const data: MonthData[] = months.map(ym => ({
      monthLabel: formatMonthLabel(ym),
      tooltipLabel: formatYearMonth(ym, 'short'),
      income: summaries.get(ym)?.income ?? 0,
      expense: summaries.get(ym)?.expense ?? 0,
      net: netTimeline.get(ym) ?? null,
    }))

    // ── 2-column grid: bar chart left, pie charts right ─────────────────────
    const grid2 = contentEl.createDiv('pw-grid-2')

    const incExpCard = renderCard(grid2, {
      title: t('trend.monthlyIncomeExpense'),
      className: 'pw-inc-exp-card',
    })
    const incExpChartWrap = incExpCard.createDiv('pw-chart-wrap')
    this.charts.push(drawIncExpChart(incExpChartWrap, data, dp))

    // ── Category pies ────────────────────────────────────────────────────────
    const gridRight = grid2.createDiv('pw-grid-right')

    const expenseMap = this.walletFile.groupByCategory(transactions, 'expense')
    const incomeMap  = this.walletFile.groupByCategory(transactions, 'income')

    const expCard = renderCard(gridRight, { title: t('dash.expenseByCategory') })
    if (expenseMap.size > 0) this.charts.push(drawPie(expCard, expenseMap, dp, (cat) => { void this.openDetailWithFilter('expense', cat) }, 200))
    else expCard.createEl('p', { text: t('dash.noData'), cls: 'pw-no-data' })

    const incCard = renderCard(gridRight, { title: t('dash.incomeByCategory') })
    if (incomeMap.size > 0) this.charts.push(drawPie(incCard, incomeMap, dp, (cat) => { void this.openDetailWithFilter('income', cat) }, 200))
    else incCard.createEl('p', { text: t('dash.noData'), cls: 'pw-no-data' })
  }

  private async openDetailWithFilter(type: TransactionType, category: string) {
    await this.openOrRevealView(DETAIL_VIEW_TYPE, {
      state: { yearMonth: this.currentYearMonth, filterType: type, filterCategory: category, resetFilters: true },
    })
  }

  private async openOrRevealView(type: string, options?: { state?: Record<string, unknown> }) {
    const existing = this.app.workspace.getLeavesOfType(type)
    const leaf = existing[0] ?? this.app.workspace.getLeaf('tab')

    await leaf.setViewState({
      type,
      active: true,
      state: options?.state,
    })

    void this.app.workspace.revealLeaf(leaf)
  }
}
