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
  controlledPage?: number
  onPageChange?: (page: number) => void
  controlledPageSize?: number
  onPageSizeChange?: (pageSize: number) => void
  controlledFilters?: Record<string, FilterValue>
  onFiltersChange?: (filters: Record<string, FilterValue>) => void
  controlledSelectedRowIds?: RowId[]
  onSelectionChange?: (rowIds: RowId[], selectedRows: T[]) => void
  defaultDensity: Density
  sheets?: SheetDef[]
  activeSheet?: string
  onSheetChange?: (sheetId: string) => void
  propIsLoading?: boolean
  propIsFetching?: boolean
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
    controlledPage,
    onPageChange,
    controlledPageSize,
    onPageSizeChange,
    controlledFilters,
    onFiltersChange,
    controlledSelectedRowIds,
    onSelectionChange,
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
  const [internalFilters, setInternalFilters] = useState<Record<string, FilterValue>>({})
  const [search, setSearchState] = useState('')
  const [internalPage, setInternalPage] = useState(1)
  const [internalPageSize, setInternalPageSize] = useState(defaultPageSize)
  const [density, setDensity] = useState<Density>(initialPreferences?.density ?? defaultDensity)
  const [internalSelectedRowIds, setInternalSelectedRowIds] = useState<Set<RowId>>(() => new Set())

  const filters = controlledFilters ?? internalFilters
  const page = controlledPage ?? internalPage
  const pageSize = controlledPageSize ?? internalPageSize
  const selectedRowIds = useMemo(
    () => (controlledSelectedRowIds ? new Set(controlledSelectedRowIds) : internalSelectedRowIds),
    [controlledSelectedRowIds, internalSelectedRowIds],
  )

  // Latest filters and selection, so several changes in one event build on each other in both
  // controlled and uncontrolled mode. Handlers write them as they change; committed renders sync them.
  const filtersRef = useRef(filters)
  const selectionRef = useRef(selectedRowIds)
  useEffect(() => {
    filtersRef.current = filters
    selectionRef.current = selectedRowIds
  }, [filters, selectedRowIds])

  const setPage = useCallback(
    (next: number) => {
      if (controlledPage === undefined) setInternalPage(next)
      onPageChange?.(next)
    },
    [controlledPage, onPageChange],
  )

  // Changing what the grid shows (sort, filters, search, page size, sheet) starts at page 1.
  const resetPage = useCallback(() => {
    if (page !== 1) setPage(1)
  }, [page, setPage])

  const setPageSize = useCallback(
    (next: number) => {
      if (controlledPageSize === undefined) setInternalPageSize(next)
      onPageSizeChange?.(next)
      resetPage()
    },
    [controlledPageSize, onPageSizeChange, resetPage],
  )

  const setSearch = useCallback(
    (next: string) => {
      setSearchState(next)
      resetPage()
    },
    [resetPage],
  )

  // A new sheet, or new controlled filters from the parent, also starts at page 1. An uncontrolled
  // page resets during render so the server fetch sees page 1 and runs once; a controlled page is
  // told through onPageChange. Controlled filters with a controlled page are the parent's to reset.
  const filtersKey = controlledFilters === undefined ? '' : JSON.stringify(controlledFilters)
  const [shownFor, setShownFor] = useState({ sheet: activeSheet, filtersKey, resets: 0 })
  if (shownFor.sheet !== activeSheet || shownFor.filtersKey !== filtersKey) {
    const reset = controlledPage === undefined && internalPage !== 1
    if (reset) setInternalPage(1)
    setShownFor({ sheet: activeSheet, filtersKey, resets: shownFor.resets + (reset ? 1 : 0) })
  }
  const notifiedResetsRef = useRef(0)
  useEffect(() => {
    if (shownFor.resets === notifiedResetsRef.current) return
    notifiedResetsRef.current = shownFor.resets
    onPageChange?.(1)
  }, [shownFor.resets, onPageChange])

  const previousSheetRef = useRef(activeSheet)
  useEffect(() => {
    if (previousSheetRef.current === activeSheet) return
    previousSheetRef.current = activeSheet
    if (controlledPage !== undefined && controlledPage !== 1) onPageChange?.(1)
  }, [activeSheet, controlledPage, onPageChange])

  const updateFilters = useCallback(
    (updater: (current: Record<string, FilterValue>) => Record<string, FilterValue>) => {
      const next = updater(filtersRef.current)
      filtersRef.current = next
      if (controlledFilters === undefined) setInternalFilters(next)
      onFiltersChange?.(next)
    },
    [controlledFilters, onFiltersChange],
  )

  const [serverItems, setServerItems] = useState<T[]>([])
  const [serverTotal, setServerTotal] = useState(0)
  // Index of the first shown server row: stays with the shown rows while the next page loads.
  const [serverStart, setServerStart] = useState(0)
  const [serverLoading, setServerLoading] = useState(false)
  const [serverError, setServerError] = useState<unknown>(null)
  const requestIdRef = useRef(0)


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
        setServerStart((page - 1) * pageSize)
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

  // Server mode: a reload with rows already on screen is a refetch, not a first load.
  const isLoading = dataSource ? serverLoading && serverItems.length === 0 : Boolean(options.propIsLoading)
  const isFetching = dataSource ? serverLoading && serverItems.length > 0 : Boolean(options.propIsFetching)
  const startIndex = dataSource ? serverStart : (page - 1) * pageSize
  const isError = dataSource ? serverError !== null : Boolean(options.propIsError)
  const error = dataSource ? serverError : options.propError

  const toggleSort = useCallback(
    (columnId: string) => {
      setSort((current) => {
        if (!current || current.field !== columnId) return { field: columnId, direction: 'asc' }
        if (current.direction === 'asc') return { field: columnId, direction: 'desc' }
        return null
      })
      resetPage()
    },
    [resetPage],
  )

  const setFilter = useCallback(
    (columnId: string, value: FilterValue) => {
      updateFilters((current) => ({ ...current, [columnId]: value }))
      resetPage()
    },
    [updateFilters, resetPage],
  )

  const clearFilter = useCallback(
    (columnId: string) => {
      updateFilters((current) => {
        const next = { ...current }
        delete next[columnId]
        return next
      })
      resetPage()
    },
    [updateFilters, resetPage],
  )

  const clearAllFilters = useCallback(() => {
    updateFilters(() => ({}))
    setSearch('')
  }, [updateFilters, setSearch])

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

  const setSelection = useCallback(
    (next: Set<RowId>) => {
      selectionRef.current = next
      if (controlledSelectedRowIds === undefined) setInternalSelectedRowIds(next)
      if (onSelectionChange) {
        const source = dataSource ? serverItems : rows ?? []
        onSelectionChange(
          Array.from(next),
          source.filter((row) => next.has(getRowId(row))),
        )
      }
    },
    [controlledSelectedRowIds, onSelectionChange, dataSource, serverItems, rows, getRowId],
  )

  const toggleRowSelected = useCallback(
    (rowId: RowId) => {
      if (rowSelection === 'none') return
      const current = selectionRef.current
      const next =
        rowSelection === 'single'
          ? current.has(rowId)
            ? new Set<RowId>()
            : new Set<RowId>([rowId])
          : new Set(current)
      if (rowSelection !== 'single') {
        if (next.has(rowId)) next.delete(rowId)
        else next.add(rowId)
      }
      setSelection(next)
    },
    [rowSelection, setSelection],
  )

  const clearSelection = useCallback(() => setSelection(new Set()), [setSelection])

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
    setSelection,
    toggleRowSelected,
    pageRows,
    startIndex,
    totalCount,
    isLoading,
    isFetching,
    isError,
    error,
    api,
  }
}
