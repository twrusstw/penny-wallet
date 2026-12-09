import { describe, it, expect } from 'vitest'
import { buildFullDate, resolveTargetMonths } from '../../src/view/detailDateRange'

describe('buildFullDate', () => {
  it('resolves MM/DD relative to yearMonth', () => {
    expect(buildFullDate('2026-11', '11/08')).toBe('2026-11-08')
    expect(buildFullDate('2025-12', '12/31')).toBe('2025-12-31')
  })

  it('preserves full YYYY-MM-DD dates if present', () => {
    expect(buildFullDate('2026-11', '2026-11-08')).toBe('2026-11-08')
  })
})

describe('resolveTargetMonths', () => {
  const allMonths = ['2025-12', '2026-01', '2026-06', '2026-11', '2026-12']

  it('returns only currentYearMonth when no date filters are set', () => {
    expect(resolveTargetMonths(allMonths, '2026-12', null, null)).toEqual(['2026-12'])
  })

  it('returns all months within custom cross-month range', () => {
    expect(resolveTargetMonths(allMonths, '2026-12', '2026-01-01', '2026-12-09')).toEqual([
      '2026-01', '2026-06', '2026-11', '2026-12',
    ])
  })

  it('uses currentYearMonth as fallback bound when only one end is set', () => {
    expect(resolveTargetMonths(allMonths, '2026-12', '2026-06-01', null)).toEqual([
      '2026-06', '2026-11', '2026-12',
    ])
    expect(resolveTargetMonths(allMonths, '2026-01', null, '2026-06-30')).toEqual([
      '2026-01', '2026-06',
    ])
  })

  it('returns empty array when dateFrom > dateTo', () => {
    expect(resolveTargetMonths(allMonths, '2026-12', '2026-12-10', '2026-12-01')).toEqual([])
  })
})
