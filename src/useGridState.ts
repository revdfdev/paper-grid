import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getColumnValue, matchesMultiSelect, matchesText } from './filter-utils.js'
import type {
  ColumnDef,
  ColumnPreference,
  DataSource,
  Density,
  FilterValue,
  GridPreferences,
  PaperGridApi,
  RowId,
  RowSelectionMode,
  SheetDef,
  SortState,
} from './types.js'

function compareValues(a: string | number | null | undefined, b: string | number | null | undefined): number {
  if (a === b) return 0
  if (a === null || a === undefined) return -1
  if (b === null || b === undefined) return 1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b))
}

export interface UseGridStateOptions<T> {
  columns: ColumnDef<T>[]
  rows?: T[]
  dataSource?: DataSource<T>
  getRowId: (row: T) => RowId
  rowSelection: RowSelectionMode
  pageSizeOptions: number[]
  defaultPageSize: number
  defaultDensity: Density
  sheets?: SheetDef[]
  activeSheet?: string
  onSheetChange?: (sheetId: string) => void
  propIsLoading?: boolean
  propIsError?: boolean
  propError?: unknown
  initialPreferences?: GridPreferences
  onPreferencesChange?: (preferences: GridPreferences) => void
}

export function useGridState<T>(options: UseGridStateOptions<T>) {
  const {
    columns,
    rows,
    dataSource,
    getRowId,
    rowSelection,
    defaultPageSize,
    defaultDensity,
    activeSheet,
    initialPreferences,
  } = options

  const [columnOrder, setColumnOrder] = useState<string[]>(
    () => initialPreferences?.columnOrder ?? columns.map((c) => c.columnId),
  )
  const [hiddenColumnIds, setHiddenColumnIds] = useState<Set<string>>(
    () => new Set(initialPreferences?.hiddenColumnIds ?? []),
  )
  const [columnPrefs, setColumnPrefs] = useState<Record<string, ColumnPreference>>(
    () => initialPreferences?.columns ?? {},
  )
  const [sort, setSort] = useState<SortState | null>(null)
  const [filters, setFilters] = useState<Record<string, FilterValue>>({})
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(defaultPageSize)
  const [density, setDensity] = useState<Density>(initialPreferences?.density ?? defaultDensity)
  const [selectedRowIds, setSelectedRowIds] = useState<Set<RowId>>(() => new Set())

  const [serverItems, setServerItems] = useState<T[]>([])
  const [serverTotal, setServerTotal] = useState(0)
  const [serverLoading, setServerLoading] = useState(false)
  const [serverError, setServerError] = useState<unknown>(null)
  const requestIdRef = useRef(0)

  // Any change that should move the server/client view back to page 1.
  useEffect(() => {
    setPage(1)
  }, [sort, filters, search, activeSheet, pageSize])

  const orderedColumns = useMemo(() => {
    const byId = new Map(columns.map((c) => [c.columnId, c]))
    const unordered = columns.filter((c) => !columnOrder.includes(c.columnId)).map((c) => c.columnId)
    return [...columnOrder, ...unordered]
      .map((id) => byId.get(id))
      .filter((c): c is ColumnDef<T> => Boolean(c))
      .map((c) => {
        const override = columnPrefs[c.columnId]?.pinned
        return override === undefined ? c : { ...c, pinned: override ?? undefined }
      })
  }, [columns, columnOrder, columnPrefs])

  const visibleColumns = useMemo(
    () => orderedColumns.filter((c) => !hiddenColumnIds.has(c.columnId)),
    [orderedColumns, hiddenColumnIds],
  )

  const setColumnPin = useCallback((columnId: string, pinned: 'left' | 'right' | null) => {
    setColumnPrefs((current) => ({ ...current, [columnId]: { ...current[columnId], pinned } }))
  }, [])

  const { onPreferencesChange } = options
  useEffect(() => {
    onPreferencesChange?.({ columnOrder, hiddenColumnIds: Array.from(hiddenColumnIds), density, columns: columnPrefs })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columnOrder, hiddenColumnIds, density, columnPrefs])

  const runServerFetch = useCallback(() => {
    if (!dataSource) return
    const requestId = ++requestIdRef.current
    setServerLoading(true)
    setServerError(null)
    dataSource
      .fetchPage({ page, pageSize, sort, filters, search, sheet: activeSheet })
      .then((result) => {
        if (requestId !== requestIdRef.current) return
        setServerItems(result.items)
        setServerTotal(result.totalCount)
      })
      .catch((err: unknown) => {
        if (requestId !== requestIdRef.current) return
        setServerError(err)
      })
      .finally(() => {
        if (requestId !== requestIdRef.current) return
        setServerLoading(false)
      })
  }, [dataSource, page, pageSize, sort, filters, search, activeSheet])

  useEffect(() => {
    if (dataSource) runServerFetch()
  }, [dataSource, runServerFetch])

  const clientFiltered = useMemo(() => {
    if (dataSource || !rows) return []
    let result = rows

    if (search.trim()) {
      const query = search.trim()
      result = result.filter((row) =>
        visibleColumns.some((col) => matchesText(getColumnValue(col, row), query)),
      )
    }

    for (const [columnId, value] of Object.entries(filters)) {
      const column = columns.find((c) => c.columnId === columnId)
      if (!column?.filter) continue
      if (column.filter.type === 'text' && typeof value === 'string' && value.trim()) {
        result = result.filter((row) => matchesText(getColumnValue(column, row), value))
      } else if (column.filter.type === 'multiSelect' && Array.isArray(value) && value.length > 0) {
        result = result.filter((row) => matchesMultiSelect(getColumnValue(column, row), value))
      }
    }

    if (sort) {
      const column = columns.find((c) => c.columnId === sort.field)
      if (column) {
        const direction = sort.direction === 'asc' ? 1 : -1
        result = [...result].sort(
          (a, b) => direction * compareValues(getColumnValue(column, a), getColumnValue(column, b)),
        )
      }
    }

    return result
  }, [dataSource, rows, search, filters, sort, columns, visibleColumns])

  const totalCount = dataSource ? serverTotal : clientFiltered.length

  const pageRows = useMemo(() => {
    if (dataSource) return serverItems
    const start = (page - 1) * pageSize
    return clientFiltered.slice(start, start + pageSize)
  }, [dataSource, serverItems, clientFiltered, page, pageSize])

  const isLoading = dataSource ? serverLoading : Boolean(options.propIsLoading)
  const isError = dataSource ? serverError !== null : Boolean(options.propIsError)
  const error = dataSource ? serverError : options.propError

  const toggleSort = useCallback(
    (columnId: string) => {
      setSort((current) => {
        if (!current || current.field !== columnId) return { field: columnId, direction: 'asc' }
        if (current.direction === 'asc') return { field: columnId, direction: 'desc' }
        return null
      })
    },
    [],
  )

  const setFilter = useCallback((columnId: string, value: FilterValue) => {
    setFilters((current) => ({ ...current, [columnId]: value }))
  }, [])

  const clearFilter = useCallback((columnId: string) => {
    setFilters((current) => {
      const next = { ...current }
      delete next[columnId]
      return next
    })
  }, [])

  const clearAllFilters = useCallback(() => {
    setFilters({})
    setSearch('')
  }, [])

  const toggleColumnVisible = useCallback((columnId: string) => {
    setHiddenColumnIds((current) => {
      const next = new Set(current)
      if (next.has(columnId)) next.delete(columnId)
      else next.add(columnId)
      return next
    })
  }, [])

  const reorderColumns = useCallback((fromId: string, toId: string) => {
    setColumnOrder((current) => {
      const next = [...current]
      const fromIndex = next.indexOf(fromId)
      const toIndex = next.indexOf(toId)
      if (fromIndex === -1 || toIndex === -1) return current
      next.splice(fromIndex, 1)
      next.splice(toIndex, 0, fromId)
      return next
    })
  }, [])

  const toggleRowSelected = useCallback(
    (rowId: RowId) => {
      if (rowSelection === 'none') return
      setSelectedRowIds((current) => {
        if (rowSelection === 'single') return current.has(rowId) ? new Set() : new Set([rowId])
        const next = new Set(current)
        if (next.has(rowId)) next.delete(rowId)
        else next.add(rowId)
        return next
      })
    },
    [rowSelection],
  )

  const clearSelection = useCallback(() => setSelectedRowIds(new Set()), [])

  const api = useMemo<PaperGridApi<T>>(
    () => ({
      refreshData: () => {
        if (dataSource) runServerFetch()
      },
      clearSelection,
      getSelectedRowIds: () => Array.from(selectedRowIds),
      getSelectedRows: () => {
        const source = dataSource ? serverItems : rows ?? []
        return source.filter((row) => selectedRowIds.has(getRowId(row)))
      },
    }),
    [dataSource, runServerFetch, clearSelection, selectedRowIds, rows, serverItems, getRowId],
  )

  return {
    orderedColumns,
    visibleColumns,
    hiddenColumnIds,
    toggleColumnVisible,
    reorderColumns,
    setColumnPin,
    sort,
    toggleSort,
    filters,
    setFilter,
    clearFilter,
    clearAllFilters,
    search,
    setSearch,
    page,
    setPage,
    pageSize,
    setPageSize,
    density,
    setDensity,
    selectedRowIds,
    toggleRowSelected,
    pageRows,
    totalCount,
    isLoading,
    isError,
    error,
    api,
  }
}
