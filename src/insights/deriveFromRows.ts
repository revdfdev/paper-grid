import type { AggregateQuery, AggregateResult } from '../charts/types.js'
import { getColumnValue, matchesMultiSelect, matchesText } from '../filter-utils.js'
import type { ColumnDef } from '../types.js'

/**
 * Answers a query from the grid's own in-memory `rows`, for client-mode grids
 * with no backend aggregate endpoint. Only understands the `sum:field` /
 * `avg:field` / `count:*` / `distribution:field` metrics this package's own
 * suggestion generator produces. Honors `query.filters` the same way the
 * grid's own column filters do, so a chart saved with filters reproduces the
 * same slice of data wherever it's rendered next.
 */
function applyFilters<T>(source: T[], columns: ColumnDef<T>[], filters: AggregateQuery['filters']): T[] {
  if (!filters) return source
  let result = source
  for (const [columnId, value] of Object.entries(filters)) {
    const column = columns.find((c) => c.columnId === columnId)
    if (!column?.filter) continue
    if (column.filter.type === 'text' && typeof value === 'string' && value.trim()) {
      result = result.filter((row) => matchesText(getColumnValue(column, row), value))
    } else if (column.filter.type === 'multiSelect' && Array.isArray(value) && value.length > 0) {
      result = result.filter((row) => matchesMultiSelect(getColumnValue(column, row), value))
    }
  }
  return result
}

export function deriveAggregateFromRows<T>(allRows: T[], columns: ColumnDef<T>[], query: AggregateQuery): AggregateResult {
  const columnById = new Map(columns.map((c) => [c.columnId, c]))
  const rows = applyFilters(allRows, columns, query.filters)
  const [agg, field] = query.metric.split(':')

  // Count counts every row; the other metrics use only rows whose field holds a number, so a
  // blank or non-numeric value is left out instead of counted as 0.
  const numericValue = (row: T): number | null => {
    if (!field || field === '*') return 1
    const column = columnById.get(field)
    const raw = column?.getValue ? column.getValue(row) : (row as Record<string, unknown>)[field]
    if (raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) return null
    const n = typeof raw === 'number' ? raw : Number(raw)
    return Number.isFinite(n) ? n : null
  }
  const numbersOf = (source: T[]) =>
    source.map(numericValue).filter((v): v is number => v !== null)

  if (agg === 'distribution') {
    const values = numbersOf(rows)
    const n = values.length
    if (n === 0) return { buckets: [], mean: 0, stdDev: 0, sampleSize: 0 }
    const mean = values.reduce((a, b) => a + b, 0) / n
    const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / n
    const stdDev = Math.sqrt(variance)

    // reduce, not Math.min(...values): spreading a large array overflows the call stack.
    const min = values.reduce((a, b) => Math.min(a, b))
    const max = values.reduce((a, b) => Math.max(a, b))
    const binCount = 8
    const binWidth = (max - min) / binCount || 1
    // Bins narrower than 1 need decimals, or neighbouring bins share a label. Older engines throw
    // above 20 fraction digits.
    const decimals = binWidth >= 1 ? 0 : Math.min(20, Math.ceil(-Math.log10(binWidth)))
    const buckets = Array.from({ length: binCount }, (_, i) => ({
      key: (min + i * binWidth).toLocaleString(undefined, { maximumFractionDigits: decimals }),
      value: 0,
    }))
    for (const v of values) {
      const idx = Math.min(binCount - 1, Math.max(0, Math.floor((v - min) / binWidth)))
      buckets[idx].value += 1
    }
    return { buckets, mean, stdDev, sampleSize: n }
  }

  const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0)
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
  const reduceValues = (values: number[]) => (agg === 'avg' ? average(values) : sum(values))

  if (!query.groupBy) {
    const values = numbersOf(rows)
    // An average of no numbers has no value; a sum or count of nothing is 0.
    if (agg === 'avg' && values.length === 0) return { buckets: [] }
    return { buckets: [{ key: field ?? 'value', value: reduceValues(values) }] }
  }

  const groupColumn = columnById.get(query.groupBy)
  const groups = new Map<string, number[]>()
  for (const row of rows) {
    const raw = groupColumn?.getValue ? groupColumn.getValue(row) : (row as Record<string, unknown>)[query.groupBy]
    const key = String(raw ?? 'Unknown')
    const bucket = groups.get(key) ?? []
    const value = numericValue(row)
    if (value !== null) bucket.push(value)
    groups.set(key, bucket)
  }

  // An average of a group with no numbers has no value, so that group is left out.
  const buckets = Array.from(groups.entries())
    .filter(([, values]) => agg !== 'avg' || values.length > 0)
    .map(([key, values]) => ({ key, value: reduceValues(values) }))
    .sort((a, b) => a.key.localeCompare(b.key))

  return { buckets }
}
