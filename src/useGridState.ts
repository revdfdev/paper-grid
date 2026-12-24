import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getColumnValue, matchesMultiSelect, matchesText } from './filter-utils.js'
import type {
  ColumnDef,
  ColumnPreference,
  DataSource,
  Density,
  FetchParams,
  FilterValue,
  GridPreferences,
  PaperGridApi,
  RowId,
  RowSelectionMode,
  SheetDef,
  SortState,
} from './types.js'

// Server mode waits this long after the last search or filter keystroke before fetching.
const TYPING_DEBOUNCE_MS = 300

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

  // Changes made earlier in the same event, so several changes in one event build on each other
  // before React re-renders. Cleared once the event's handlers finish: after that the props (or
  // internal state) are the truth, including when a controlled parent refused the change.
  const pendingFiltersRef = useRef<Record<string, FilterValue> | null>(null)
  const pendingSelectionRef = useRef<Set<RowId> | null>(null)
  // Search ('') and text filter columns the user typed into, so only typing waits before a server
  // fetch; text the parent sets in code fetches at once.
  const typedByUserRef = useRef(new Set<string>())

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

  // The page size the grid's own picker already asked page 1 for, so the reset effect below does
  // not ask again when that size arrives before the parent's new page.
  const pageResetForSizeRef = useRef<number | null>(null)
  const setPageSize = useCallback(
    (next: number) => {
      if (controlledPageSize === undefined) setInternalPageSize(next)
      onPageSizeChange?.(next)
      if (page !== 1) pageResetForSizeRef.current = next
      resetPage()
    },
    [controlledPageSize, onPageSizeChange, page, resetPage],
  )

  const setSearch = useCallback(
    (next: string) => {
      typedByUserRef.current.add('')
      setSearchState(next)
      resetPage()
    },
    [resetPage],
  )

  // A new sheet, page size, or new controlled filters from the parent also starts at page 1. An
  // uncontrolled page resets during render so the server fetch sees page 1 and runs once; a
  // controlled page is told through onPageChange. Controlled filters with a controlled page are the
  // parent's to reset.
  const filtersKey = controlledFilters === undefined ? '' : JSON.stringify(controlledFilters)
  const [shownFor, setShownFor] = useState({ sheet: activeSheet, pageSize, filtersKey, resets: 0 })
  if (shownFor.sheet !== activeSheet || shownFor.pageSize !== pageSize || shownFor.filtersKey !== filtersKey) {
    const reset = controlledPage === undefined && internalPage !== 1
    if (reset) setInternalPage(1)
    setShownFor({ sheet: activeSheet, pageSize, filtersKey, resets: shownFor.resets + (reset ? 1 : 0) })
  }
  const notifiedResetsRef = useRef(0)
  useEffect(() => {
    if (shownFor.resets === notifiedResetsRef.current) return
    notifiedResetsRef.current = shownFor.resets
    onPageChange?.(1)
  }, [shownFor.resets, onPageChange])

  const previousShownRef = useRef({ sheet: activeSheet, pageSize })
  useEffect(() => {
    const previous = previousShownRef.current
    if (previous.sheet === activeSheet && previous.pageSize === pageSize) return
    previousShownRef.current = { sheet: activeSheet, pageSize }
    const alreadyAsked = previous.sheet === activeSheet && pageResetForSizeRef.current === pageSize
    pageResetForSizeRef.current = null
    if (alreadyAsked) return
    if (controlledPage !== undefined && controlledPage !== 1) onPageChange?.(1)
  }, [activeSheet, pageSize, controlledPage, onPageChange])

  const updateFilters = useCallback(
    (updater: (current: Record<string, FilterValue>) => Record<string, FilterValue>) => {
      const next = updater(pendingFiltersRef.current ?? filters)
      holdForEvent(pendingFiltersRef, next)
      if (controlledFilters === undefined) setInternalFilters(next)
      onFiltersChange?.(next)
    },
    [filters, controlledFilters, onFiltersChange],
  )

  const [serverItems, setServerItems] = useState<T[]>([])
  const [serverTotal, setServerTotal] = useState(0)
  // Index of the first shown server row: stays with the shown rows while the next page loads.
  const [serverStart, setServerStart] = useState(0)
  const [serverLoading, setServerLoading] = useState(false)
  const [serverError, setServerError] = useState<unknown>(null)
  const requestIdRef = useRef(0)


  // columnOrder plus the columns that arrived after it was set, such as ones named by the first server response.
  const mergedOrder = useMemo(() => {
    const byId = new Map(columns.map((c) => [c.columnId, c]))
    const unordered = columns.filter((c) => !columnOrder.includes(c.columnId)).map((c) => c.columnId)
    if (unordered.length === 0) return columnOrder
    // Insert newly added columns before trailing right-pinned columns (e.g. actions).
    const firstTrailingRight = columnOrder.findIndex((_, idx) =>
      columnOrder.slice(idx).every((tailId) => {
        const col = byId.get(tailId)
        const effPin = columnPrefs[tailId]?.pinned !== undefined ? columnPrefs[tailId].pinned : col?.pinned
        return effPin === 'right'
      }),
    )
    return firstTrailingRight === -1
      ? [...columnOrder, ...unordered]
      : [...columnOrder.slice(0, firstTrailingRight), ...unordered, ...columnOrder.slice(firstTrailingRight)]
  }, [columns, columnOrder, columnPrefs])

  const orderedColumns = useMemo(() => {
    const byId = new Map(columns.map((c) => [c.columnId, c]))
    return mergedOrder
      .map((id) => byId.get(id))
      .filter((c): c is ColumnDef<T> => Boolean(c))
      .map((c) => {
        const override = columnPrefs[c.columnId]?.pinned
        return override === undefined ? c : { ...c, pinned: override ?? undefined }
      })
  }, [columns, mergedOrder, columnPrefs])

  const visibleColumns = useMemo(
    () => orderedColumns.filter((c) => !hiddenColumnIds.has(c.columnId)),
    [orderedColumns, hiddenColumnIds],
  )

  const setColumnPin = useCallback((columnId: string, pinned: 'left' | 'right' | null) => {
    setColumnPrefs((current) => ({ ...current, [columnId]: { ...current[columnId], pinned } }))
  }, [])

  const { onPreferencesChange } = options
  const didMountPrefsRef = useRef(false)
  useEffect(() => {
    if (!didMountPrefsRef.current) {
      didMountPrefsRef.current = true
      return
    }
    onPreferencesChange?.({ columnOrder, hiddenColumnIds: Array.from(hiddenColumnIds), density, columns: columnPrefs })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columnOrder, hiddenColumnIds, density, columnPrefs])

  // The request as a key, so a parent re-render with equal values (a new filters object, a new
  // inline onPageChange) does not fetch again. A new dataSource still does: it means the backend changed.
  const requestKey = JSON.stringify({ page, pageSize, sort, filters, search, sheet: activeSheet })
  const setPageRef = useRef(setPage)
  useEffect(() => {
    setPageRef.current = setPage
  }, [setPage])

  const runServerFetch = useCallback(() => {
    if (!dataSource) return
    const params: FetchParams = JSON.parse(requestKey)
    const requestId = ++requestIdRef.current
    setServerLoading(true)
    setServerError(null)
    dataSource
      .fetchPage(params)
      .then((result) => {
        if (requestId !== requestIdRef.current) return
        setServerItems(result.items)
        setServerTotal(result.totalCount)
        setServerStart((params.page - 1) * params.pageSize)
        // Rows were removed on the server. The response is shown even if the parent keeps the page.
        const lastPage = Math.max(1, Math.ceil(result.totalCount / params.pageSize))
        if (result.items.length === 0 && params.page > lastPage) setPageRef.current(lastPage)
      })
      .catch((err: unknown) => {
        if (requestId !== requestIdRef.current) return
        setServerError(err)
      })
      .finally(() => {
        if (requestId !== requestIdRef.current) return
        setServerLoading(false)
      })
  }, [dataSource, requestKey])

  // Text the user typed (search and text filters) waits for typing to stop; anything else, including
  // clearing text and text the parent sets, fetches at once. A fetch in flight is stale once typing starts.
  const typed: Record<string, string> = { '': search }
  for (const [columnId, value] of Object.entries(filters)) {
    if (typeof value === 'string') typed[columnId] = value
  }
  const typedKey = JSON.stringify(typed)
  const lastTypedRef = useRef(typed)
  useEffect(() => {
    if (!dataSource) return
    const previous = lastTypedRef.current
    const current: Record<string, string> = JSON.parse(typedKey)
    lastTypedRef.current = current
    const typedByUser = typedByUserRef.current
    typedByUserRef.current = new Set()
    const typedText = Object.entries(current).some(
      ([key, value]) => value !== '' && value !== previous[key] && typedByUser.has(key),
    )
    if (!typedText) {
      runServerFetch()
      return
    }
    requestIdRef.current += 1
    const timer = setTimeout(runServerFetch, TYPING_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [dataSource, runServerFetch, typedKey])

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

  // Client mode: rows are there once they have loaded at least once and no load or error is
  // showing. Before that, an empty `rows` is not "everything was deleted", so a restored page
  // and selection stay as they are.
  const [hadRows, setHadRows] = useState(false)
  if (!hadRows && rows && rows.length > 0) setHadRows(true)
  const clientRowsReady =
    !dataSource && !options.propIsLoading && !options.propIsError && (hadRows || (rows?.length ?? 0) > 0)

  // Client mode: a page past the end (rows shrank) shows the last page and moves the page there.
  const lastPage = Math.max(1, Math.ceil(totalCount / pageSize))
  const shownPage = clientRowsReady ? Math.min(page, lastPage) : page
  useEffect(() => {
    if (shownPage !== page) setPage(shownPage)
  }, [shownPage, page, setPage])

  const pageRows = useMemo(() => {
    if (dataSource) return serverItems
    const start = (shownPage - 1) * pageSize
    return clientFiltered.slice(start, start + pageSize)
  }, [dataSource, serverItems, clientFiltered, shownPage, pageSize])

  // Server mode: a reload with rows already on screen is a refetch, not a first load.
  const isLoading = dataSource ? serverLoading && serverItems.length === 0 : Boolean(options.propIsLoading)
  const isFetching = dataSource ? serverLoading && serverItems.length > 0 : Boolean(options.propIsFetching)
  const startIndex = dataSource ? serverStart : (shownPage - 1) * pageSize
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
      if (typeof value === 'string') typedByUserRef.current.add(columnId)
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
    const next = [...mergedOrder]
    const fromIndex = next.indexOf(fromId)
    const toIndex = next.indexOf(toId)
    if (fromIndex === -1 || toIndex === -1) return
    next.splice(fromIndex, 1)
    next.splice(toIndex, 0, fromId)
    setColumnOrder(next)
  }, [mergedOrder])

  // Rows behind selected ids. Server mode only has the current page, so rows selected on other
  // pages come from the copy kept when they were selected.
  const selectedRowCacheRef = useRef(new Map<RowId, T>())
  const rowsForSelection = useCallback(
    (ids: Set<RowId>) => {
      const source = dataSource ? serverItems : rows ?? []
      const fresh = new Map(source.map((row) => [getRowId(row), row]))
      const out: T[] = []
      for (const id of ids) {
        const row = fresh.get(id) ?? selectedRowCacheRef.current.get(id)
        if (row !== undefined) out.push(row)
      }
      return out
    },
    [dataSource, serverItems, rows, getRowId],
  )

  const setSelection = useCallback(
    (next: Set<RowId>) => {
      holdForEvent(pendingSelectionRef, next)
      const selectedRows = rowsForSelection(next)
      selectedRowCacheRef.current = new Map(selectedRows.map((row) => [getRowId(row), row]))
      if (controlledSelectedRowIds === undefined) setInternalSelectedRowIds(next)
      onSelectionChange?.(Array.from(next), selectedRows)
    },
    [controlledSelectedRowIds, onSelectionChange, rowsForSelection, getRowId],
  )

  // Client mode: rows that left `rows` (deleted, filtered out by the parent) leave the selection.
  // Runs only when the row ids change, so a selection of a row that is not there yet survives, and
  // a parent re-render (new rows or selectedRowIds array, new callbacks) cannot loop through it.
  const rowIdsKey = rows && clientRowsReady ? JSON.stringify(rows.map(getRowId)) : null
  const latestSelectionRef = useRef({ selectedRowIds, setSelection })
  useEffect(() => {
    latestSelectionRef.current = { selectedRowIds, setSelection }
  })
  useEffect(() => {
    if (rowIdsKey === null) return
    const present = new Set<RowId>(JSON.parse(rowIdsKey))
    const { selectedRowIds: selected, setSelection: select } = latestSelectionRef.current
    const current = Array.from(selected)
    if (current.every((id) => present.has(id))) return
    select(new Set(current.filter((id) => present.has(id))))
  }, [rowIdsKey])

  const toggleRowSelected = useCallback(
    (rowId: RowId) => {
      if (rowSelection === 'none') return
      const current = pendingSelectionRef.current ?? selectedRowIds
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
    [rowSelection, setSelection, selectedRowIds],
  )

  const clearSelection = useCallback(() => setSelection(new Set()), [setSelection])

  const api = useMemo<PaperGridApi<T>>(
    () => ({
      refreshData: () => {
        if (dataSource) runServerFetch()
      },
      clearSelection,
      getSelectedRowIds: () => Array.from(selectedRowIds),
      getSelectedRows: () => rowsForSelection(selectedRowIds),
      getVisibleColumnIds: () => visibleColumns.map((c) => c.columnId),
    }),
    [dataSource, runServerFetch, clearSelection, selectedRowIds, rowsForSelection, visibleColumns],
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
    page: shownPage,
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

function holdForEvent<V>(ref: { current: V | null }, value: V) {
  ref.current = value
  queueMicrotask(() => {
    ref.current = null
  })
}
