import { DndContext, type DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { forwardRef, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { GridBody } from './components/GridBody.js'
import { GridHeader } from './components/GridHeader.js'
import { GridPagination } from './components/GridPagination.js'
import { GridRail } from './components/GridRail.js'
import { GridStatusBar } from './components/GridStatusBar.js'
import { GridToolbar, isFilterActive } from './components/GridToolbar.js'
import { RowActionRail } from './components/RowActionRail.js'
import { SheetTabs } from './components/SheetTabs.js'
import type { AggregateQuery } from './charts/types.js'
import { ChartInsightsDialog } from './insights/ChartInsightsDialog.js'
import { deriveAggregateFromRows } from './insights/deriveFromRows.js'
import type { CellPosition, PaperGridApi, PaperGridProps } from './types.js'
import { useColumnAutosize } from './useColumnAutosize.js'
import { useGridState } from './useGridState.js'

function defaultGetErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message
  }
  return 'Failed to load data.'
}

function PaperGridInner<T>(props: PaperGridProps<T>, ref: React.ForwardedRef<PaperGridApi<T>>) {
  const {
    columns,
    rows,
    dataSource,
    getRowId,
    rowSelection = 'none',
    cellSelection = false,
    stickyHeader = true,
    framed = true,
    showRowNumbers = false,
    columnReorder = false,
    columnChooser = false,
    searchable = true,
    pageSizeOptions = [10, 25, 50, 100],
    defaultPageSize = 10,
    page: controlledPage,
    onPageChange,
    pageSize: controlledPageSize,
    onPageSizeChange,
    filters: controlledFilters,
    onFiltersChange,
    selectedRowIds: controlledSelectedRowIds,
    onSelectionChange,
    entityLabelPlural,
    density = 'comfortable',
    sheets,
    activeSheet,
    onSheetChange,
    onSheetAdd,
    toolbar,
    isLoading,
    isFetching,
    isError,
    error,
    onRetry,
    emptyMessage = 'No records found.',
    emptyAction,
    title,
    description,
    actions,
    globalFilters,
    insights,
    rowActions,
    initialPreferences,
    onPreferencesChange,
    className,
  } = props

  // State, not a ref: autosize must re-run once the container exists.
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const [selectedCell, setSelectedCell] = useState<CellPosition | null>(null)
  const [insightsOpen, setInsightsOpen] = useState(false)

  const state = useGridState({
    columns,
    rows,
    dataSource,
    getRowId,
    rowSelection,
    pageSizeOptions,
    defaultPageSize,
    controlledPage,
    onPageChange,
    controlledPageSize,
    onPageSizeChange,
    controlledFilters,
    onFiltersChange,
    controlledSelectedRowIds,
    onSelectionChange,
    defaultDensity: density,
    sheets,
    activeSheet,
    onSheetChange,
    propIsLoading: isLoading,
    propIsFetching: isFetching,
    propIsError: isError,
    propError: error,
    initialPreferences,
    onPreferencesChange,
  })

  useImperativeHandle(ref, () => state.api, [state.api])

  // The rows can scroll inside the grid: a new page, page size or sheet starts at its first row.
  const rowsAreaRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (rowsAreaRef.current) rowsAreaRef.current.scrollTop = 0
  }, [state.page, state.pageSize, activeSheet])

  const columnWidths = useColumnAutosize(
    container,
    useMemo(() => state.visibleColumns.map((c) => c.columnId), [state.visibleColumns]),
  )

  const allSelected =
    state.pageRows.length > 0 && state.pageRows.every((row) => state.selectedRowIds.has(getRowId(row)))

  const toggleSelectAllOnPage = () => {
    const next = new Set(state.selectedRowIds)
    for (const row of state.pageRows) {
      if (allSelected) next.delete(getRowId(row))
      else next.add(getRowId(row))
    }
    state.setSelection(next)
  }

  const colSpan =
    state.visibleColumns.length + (rowSelection !== 'none' ? 1 : 0) + (showRowNumbers ? 1 : 0)

  const runInsightQuery = async (query: AggregateQuery) => {
    if (insights?.dataSource) return insights.dataSource.fetchAggregate(query)
    return deriveAggregateFromRows(rows ?? [], columns, query)
  }

  const hasHeader = Boolean(title || description || actions)
  const isFiltered =
    state.search.trim().length > 0 || Object.values(state.filters).some((value) => isFilterActive(value))

  const inDialog = Boolean(container?.closest('[role="dialog"]'))

  const dndSensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))
  const handleColumnDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (over && active.id !== over.id) state.reorderColumns(String(active.id), String(over.id))
  }

  return (
    <div ref={setContainer} className={['flex flex-col gap-4', className].filter(Boolean).join(' ')}>
      {hasHeader ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            {title ? <h2 className="text-lg font-semibold text-base-content">{title}</h2> : null}
            {description ? <p className="mt-0.5 text-sm text-base-content/60">{description}</p> : null}
          </div>
          {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}

      <div
        className={[
          // isolate: the grid's sticky cells stay below whatever the page puts above it.
          'isolate flex items-stretch overflow-hidden bg-base-100',
          // With its height limited (className), the grid shrinks and its rows scroll, but it never collapses.
          state.pageRows.length > 4 ? 'min-h-80' : 'shrink-0',
          framed ? 'rounded-[var(--paper-grid-radius,1rem)] border border-base-300 shadow-md' : '',
        ].join(' ')}
      >
        {rowActions && rowActions.length > 0 ? (
          <div className="border-r border-base-300 bg-base-100">
            <RowActionRail actions={rowActions} selectedRows={state.api.getSelectedRows()} />
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {sheets && sheets.length > 0 ? (
            <div className="border-b border-base-300 bg-base-100 px-3 py-2">
              <SheetTabs sheets={sheets} activeSheet={activeSheet} onSheetChange={onSheetChange} onSheetAdd={onSheetAdd} />
            </div>
          ) : null}

          <GridToolbar
            searchable={searchable}
            search={state.search}
            onSearchChange={state.setSearch}
            columns={state.orderedColumns}
            density={state.density}
            onDensityChange={state.setDensity}
            filters={state.filters}
            onClearFilter={state.clearFilter}
            onClearAllFilters={state.clearAllFilters}
            globalFilters={globalFilters}
            toolbar={toolbar}
          />

          <div className="h-0.5">
            {state.isFetching ? (
              <progress className="progress progress-primary block h-0.5 w-full" aria-label="Refreshing" />
            ) : null}
          </div>

          {/* isolate: sticky cells stay below the grid's own menus. */}
          <div ref={rowsAreaRef} className="isolate min-h-0 overflow-auto">
            <DndContext sensors={dndSensors} onDragEnd={handleColumnDragEnd}>
              <table className="w-full min-w-max border-separate border-spacing-0">
                <GridHeader
                  columns={state.visibleColumns}
                  sort={state.sort}
                  onToggleSort={state.toggleSort}
                  filters={state.filters}
                  onFilterChange={state.setFilter}
                  columnReorder={columnReorder}
                  showRowNumbers={showRowNumbers}
                  rowSelection={rowSelection}
                  allSelected={allSelected}
                  onToggleSelectAll={toggleSelectAllOnPage}
                  stickyHeader={stickyHeader}
                  columnWidths={columnWidths}
                  portal={!inDialog}
                  onColumnPin={state.setColumnPin}
                />
                <GridBody
                  columns={state.visibleColumns}
                  rows={state.pageRows}
                  getRowId={getRowId}
                  isLoading={state.isLoading}
                  skeletonRows={Math.min(state.pageSize, 10)}
                  isError={state.isError}
                  error={state.error}
                  onRetry={onRetry ?? (dataSource ? state.api.refreshData : undefined)}
                  emptyMessage={emptyMessage}
                  emptyAction={emptyAction}
                  isFiltered={isFiltered}
                  onClearFilters={state.clearAllFilters}
                  showRowNumbers={showRowNumbers}
                  startIndex={state.startIndex}
                  rowSelection={rowSelection}
                  selectedRowIds={state.selectedRowIds}
                  onToggleRowSelected={state.toggleRowSelected}
                  cellSelection={cellSelection}
                  selectedCell={selectedCell}
                  onSelectCell={setSelectedCell}
                  density={state.density}
                  colSpan={Math.max(colSpan, 1)}
                  columnWidths={columnWidths}
                  getErrorMessage={defaultGetErrorMessage}
                />
              </table>
            </DndContext>
          </div>

          {state.isError ? null : (
            <GridPagination
              page={state.page}
              pageSize={state.pageSize}
              pageSizeOptions={pageSizeOptions}
              totalCount={state.totalCount}
              onPageChange={state.setPage}
              onPageSizeChange={state.setPageSize}
              statusSlot={
                <GridStatusBar
                  totalCount={state.totalCount}
                  selectedCount={state.selectedRowIds.size}
                  entityLabelPlural={entityLabelPlural}
                />
              }
            />
          )}
        </div>

        {insights || columnChooser ? (
          <div className="border-l border-base-300 bg-base-100">
            <GridRail
              onOpenInsights={insights ? () => setInsightsOpen(true) : undefined}
              columnChooser={columnChooser}
              columns={state.orderedColumns}
              hiddenColumnIds={state.hiddenColumnIds}
              portal={!inDialog}
              onToggleColumn={state.toggleColumnVisible}
            />
          </div>
        ) : null}
      </div>

      {insights ? (
        <ChartInsightsDialog
          open={insightsOpen}
          onOpenChange={setInsightsOpen}
          columns={columns}
          runQuery={runInsightQuery}
          insights={insights}
        />
      ) : null}
    </div>
  )
}

export const PaperGrid = forwardRef(PaperGridInner) as <T>(
  props: PaperGridProps<T> & { ref?: React.ForwardedRef<PaperGridApi<T>> },
) => ReturnType<typeof PaperGridInner>
