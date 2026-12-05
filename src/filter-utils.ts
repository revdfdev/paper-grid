import type { ColumnDef } from './types.js'

export function getColumnValue<T>(column: ColumnDef<T>, row: T): string | number | null | undefined {
  if (column.getValue) return column.getValue(row)
  return (row as Record<string, unknown>)[column.columnId] as string | number | null | undefined
}

export function matchesText(value: string | number | null | undefined, query: string): boolean {
  if (value === null || value === undefined) return false
  return String(value).toLowerCase().includes(query.toLowerCase())
}

export function matchesMultiSelect(value: string | number | null | undefined, selected: string[]): boolean {
  if (selected.length === 0) return true
  if (value === null || value === undefined) return false
  return selected.includes(String(value))
}
