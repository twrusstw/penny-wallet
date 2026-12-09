import { Transaction } from '../types'

export interface CachedTransaction {
  tx: Transaction
  yearMonth: string
  fullDate: string
}

/** Resolve full YYYY-MM-DD date from a month key and transaction date (MM/DD or YYYY-MM-DD). */
export function buildFullDate(yearMonth: string, txDate: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(txDate)) return txDate
  const day = txDate.split('/')[1] ?? ''
  return `${yearMonth}-${day.padStart(2, '0')}`
}

/** Determine which YYYY-MM files need to be loaded for the active date range. */
export function resolveTargetMonths(
  allMonths: string[],
  currentYearMonth: string,
  dateFrom: string | null,
  dateTo: string | null,
): string[] {
  if (!dateFrom && !dateTo) return [currentYearMonth]
  if (dateFrom && dateTo && dateFrom > dateTo) return []
  const fromYm = (dateFrom ?? `${currentYearMonth}-01`).slice(0, 7)
  const toYm = (dateTo ?? `${currentYearMonth}-31`).slice(0, 7)
  if (fromYm > toYm) return []
  return allMonths.filter(ym => ym >= fromYm && ym <= toYm)
}
