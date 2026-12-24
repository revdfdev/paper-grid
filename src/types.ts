import type { ReactNode } from 'react'
import type { InsightsConfig } from './insights/types.js'

export type SortDirection = 'asc' | 'desc'

export interface SortState {
  field: string
  direction: SortDirection
}

export type FilterKind = 'text' | 'multiSelect'

export interface FilterOption {
  label: string
  value: string
}

export interface ColumnFilterDef {
  type: FilterKind
  /**
   * Required for type: 'multiSelect' unless `loadOptions` is set; with
   * `loadOptions`, it supplies labels for values already selected.
   */
  options?: FilterOption[]
  /**
   * Searches options on the server instead of listing `options`. Called when
   * the filter opens and after typing pauses; the signal aborts superseded calls.
   */
  loadOptions?: (search: string, signal: AbortSignal) => Promise<FilterOption[]>
}

export type FilterValue = string | string[]

export type ColumnDataType = 'number' | 'date' | 'category' | 'text'

export interface ColumnDef<T> {
  columnId: string
  name: string
  render: (row: T) => ReactNode
  /**
   * Returns the comparable/filterable value for this column. `render` returns a
   * ReactNode, which sort and filter can't read, so provide this whenever the
   * column isn't a plain `row[columnId]` lookup. Defaults to `row[columnId]`.
   */
  getValue?: (row: T) => string | number | null | undefined
  sortable?: boolean
  filter?: ColumnFilterDef
  minWidth?: number
  pinned?: 'left' | 'right'
  align?: 'left' | 'right' | 'center'
  /** Declares what kind of value this column holds, so chart suggestions can
   *  tell "sum this" (number) from "group by this" (category/date) columns. */
  dataType?: ColumnDataType
  /** Whether a user can pin this column at runtime via its header menu. Default true. */
  userCustomizable?: boolean
}

/** Per-column user customizations made at runtime (pin override). */
export interface ColumnPreference {
  pinned?: 'left' | 'right' | null
}

/** Everything about a grid's state a consumer might want to persist and restore. */
export interface GridPreferences {
  columnOrder?: string[]
  hiddenColumnIds?: string[]
  density?: Density
  columns?: Record<string, ColumnPreference>
}

export interface SaveDestination {
  id: string
  label: string
}

export interface RowAction<T> {
  id: string
  label: string
  icon: ReactNode
  onClick: (selectedRows: T[]) => void
  disabled?: (selectedRows: T[]) => boolean
  tone?: 'destructive'
}

export interface SheetDef {
  id: string
  name: string
  /** Optional KPI-style count shown on the sheet's tab. */
  count?: number
  icon?: ReactNode
}

export type RowSelectionMode = 'none' | 'single' | 'multi'

export type RowId = string | number

export interface CellPosition {
  rowId: RowId
  columnId: string
}

export interface FetchParams {
  page: number
  pageSize: number
  sort: SortState | null
  filters: Record<string, FilterValue>
  search: string
  sheet?: string
}

export interface FetchResult<T> {
  items: T[]
  totalCount: number
}

export interface DataSource<T> {
  fetchPage: (params: FetchParams) => Promise<FetchResult<T>>
}

export type Density = 'compact' | 'comfortable'

export interface PaperGridApi<T> {
  /** Re-runs the data source fetch (server mode) or forces a re-derive (client mode). */
  refreshData: () => void
  clearSelection: () => void
  getSelectedRowIds: () => RowId[]
  getSelectedRows: () => T[]
  /** Ids of the columns shown now, in the order shown. */
  getVisibleColumnIds: () => string[]
}

export interface PaperGridProps<T> {
  columns: ColumnDef<T>[]
  /** Client mode: the full row set. Omit when using `dataSource`. */
  rows?: T[]
  /** Server mode: fetches one page at a time. Omit when using `rows`. */
  dataSource?: DataSource<T>
  getRowId: (row: T) => RowId

  rowSelection?: RowSelectionMode
  cellSelection?: boolean
  stickyHeader?: boolean
  /** Whether the grid draws its own raised card (border, shadow, rounding). Set false
   *  when nesting PaperGrid inside a host app's own card. Default true. */
  framed?: boolean
  showRowNumbers?: boolean
  columnReorder?: boolean
  columnChooser?: boolean
  searchable?: boolean

  pageSizeOptions?: number[]
  defaultPageSize?: number
  page?: number
  onPageChange?: (page: number) => void
  pageSize?: number
  onPageSizeChange?: (pageSize: number) => void

  filters?: Record<string, FilterValue>
  onFiltersChange?: (filters: Record<string, FilterValue>) => void

  selectedRowIds?: RowId[]
  onSelectionChange?: (rowIds: RowId[], selectedRows: T[]) => void

  entityLabelPlural?: string
  density?: Density

  sheets?: SheetDef[]
  activeSheet?: string
  onSheetChange?: (sheetId: string) => void
  onSheetAdd?: () => void

  toolbar?: ReactNode

  /** First load: skeleton rows replace the body. */
  isLoading?: boolean
  /** Refresh with rows already shown: rows stay and a progress bar shows. */
  isFetching?: boolean
  isError?: boolean
  error?: unknown
  onRetry?: () => void
  emptyMessage?: string
  /** Next step shown under `emptyMessage` when there are no rows at all (e.g. a "New party" button). */
  emptyAction?: ReactNode

  /** Page-header slots, rendered above the toolbar when provided — optional, additive. */
  title?: string
  description?: string
  /** The outline/solid action-button pair (e.g. "Manage Groups" + "Add Company"). */
  actions?: ReactNode
  /** Global, grid-wide filter controls (e.g. a month picker) shown beside search. */
  globalFilters?: ReactNode

  /** Enables the toolbar's chart-insights button. Omit to leave charts out entirely. */
  insights?: InsightsConfig

  /**
   * Row-level actions shown as a vertical icon rail on the grid's left edge
   * (add/edit/view/delete/duplicate, etc). Each action receives the currently
   * selected rows; `disabled` can gate it on selection count (e.g. edit needs
   * exactly one row). Omit to leave the rail out entirely.
   */
  rowActions?: RowAction<T>[]

  initialPreferences?: GridPreferences
  onPreferencesChange?: (preferences: GridPreferences) => void

  className?: string
}
