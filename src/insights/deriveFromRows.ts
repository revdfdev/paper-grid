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

  const numericValue = (row: T): number => {
    if (!field || field === '*') return 1
    const column = columnById.get(field)
    const raw = column?.getValue ? column.getValue(row) : (row as Record<string, unknown>)[field]
    const n = typeof raw === 'number' ? raw : Number(raw)
    return Number.isFinite(n) ? n : 0
  }

  if (agg === 'distribution') {
    const values = rows.map(numericValue)
    const n = values.length
    const mean = n ? values.reduce((a, b) => a + b, 0) / n : 0
    const variance = n ? values.reduce((a, b) => a + (b - mean) ** 2, 0) / n : 0
    const stdDev = Math.sqrt(variance)

    const min = Math.min(...values, 0)
    const max = Math.max(...values, 0)
    const binCount = 8
    const binWidth = (max - min) / binCount || 1
    const buckets = Array.from({ length: binCount }, (_, i) => ({
      key: `${Math.round(min + i * binWidth).toLocaleString()}`,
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
    return { buckets: [{ key: field ?? 'value', value: reduceValues(rows.map(numericValue)) }] }
  }

  const groupColumn = columnById.get(query.groupBy)
  const groups = new Map<string, number[]>()
  for (const row of rows) {
    const raw = groupColumn?.getValue ? groupColumn.getValue(row) : (row as Record<string, unknown>)[query.groupBy]
    const key = String(raw ?? 'Unknown')
    const bucket = groups.get(key) ?? []
    bucket.push(numericValue(row))
    groups.set(key, bucket)
  }

  const buckets = Array.from(groups.entries())
    .map(([key, values]) => ({ key, value: reduceValues(values) }))
    .sort((a, b) => a.key.localeCompare(b.key))

  return { buckets }
}
