import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { computePinnedLayout } from './components/pinnedOffsets.js'
import { useGridState } from './useGridState.js'

describe('useGridState filters', () => {
  it('keeps both filter changes made in one event', () => {
    const onFiltersChange = vi.fn()
    const { result } = renderHook(() =>
      useGridState({
        columns: [],
        rows: [],
        getRowId: (r: { id: number }) => r.id,
        rowSelection: 'none',
        pageSizeOptions: [10],
        defaultPageSize: 10,
        defaultDensity: 'comfortable',
        onFiltersChange,
      }),
    )
    act(() => {
      result.current.setFilter('a', 'x')
      result.current.setFilter('b', 'y')
    })
    expect(result.current.filters).toEqual({ a: 'x', b: 'y' })
    expect(onFiltersChange).toHaveBeenLastCalledWith({ a: 'x', b: 'y' })
  })
})

describe('useGridState preferences and pinning', () => {
  it('does not call onPreferencesChange on initial mount and fires on change', () => {
    const onPreferencesChange = vi.fn()
    const { result } = renderHook(() =>
      useGridState({
        columns: [{ columnId: 'name', name: 'Name', render: () => null }],
        rows: [],
        getRowId: (r: { id: number }) => r.id,
        rowSelection: 'none',
        pageSizeOptions: [10],
        defaultPageSize: 10,
        defaultDensity: 'comfortable',
        onPreferencesChange,
      }),
    )
    expect(onPreferencesChange).not.toHaveBeenCalled()

    act(() => {
      result.current.setDensity('compact')
    })
    expect(onPreferencesChange).toHaveBeenCalledTimes(1)
    expect(onPreferencesChange).toHaveBeenCalledWith(expect.objectContaining({ density: 'compact' }))
  })

  it('inserts newly added columns before trailing right-pinned columns', () => {
    const { result } = renderHook(() =>
      useGridState({
        columns: [
          { columnId: 'name', name: 'Name', render: () => null },
          { columnId: 'extra', name: 'Extra', render: () => null },
          { columnId: 'actions', name: 'Actions', pinned: 'right', render: () => null },
        ],
        rows: [],
        getRowId: (r: { id: number }) => r.id,
        rowSelection: 'none',
        pageSizeOptions: [10],
        defaultPageSize: 10,
        defaultDensity: 'comfortable',
        initialPreferences: { columnOrder: ['name', 'actions'] },
      }),
    )
    expect(result.current.orderedColumns.map((c) => c.columnId)).toEqual(['name', 'extra', 'actions'])
  })

  it('computes cumulative sticky offsets for multiple pinned columns', () => {
    const layout = computePinnedLayout(
      [
        { columnId: 'a', name: 'A', pinned: 'left', minWidth: 100, render: () => null },
        { columnId: 'b', name: 'B', pinned: 'left', minWidth: 120, render: () => null },
        { columnId: 'c', name: 'C', render: () => null },
        { columnId: 'd', name: 'D', pinned: 'right', minWidth: 90, render: () => null },
        { columnId: 'e', name: 'E', pinned: 'right', minWidth: 80, render: () => null },
      ],
      {},
      true,
      true,
    )
    expect(layout.hasLeftPinned).toBe(true)
    expect(layout.selectionLeft).toBe(0)
    expect(layout.rowNumberLeft).toBe(40)
    expect(layout.offsets.a).toEqual({ left: 80 })
    expect(layout.offsets.b).toEqual({ left: 180 })
    expect(layout.offsets.e).toEqual({ right: 0 })
    expect(layout.offsets.d).toEqual({ right: 80 })
  })
})

describe('useGridState column reorder', () => {
  type Row = { id: number }
  const cols = (...ids: string[]) => ids.map((id) => ({ columnId: id, name: id, render: () => null }))
  const late = (initialPreferences?: { columnOrder: string[]; hiddenColumnIds?: string[] }) => {
    const onPreferencesChange = vi.fn()
    const hook = renderHook(
      ({ columns }) =>
        useGridState<Row>({
          columns,
          rows: [],
          getRowId: (r) => r.id,
          rowSelection: 'none',
          pageSizeOptions: [10],
          defaultPageSize: 10,
          defaultDensity: 'comfortable',
          initialPreferences,
          onPreferencesChange,
        }),
      { initialProps: { columns: cols('name', 'net') } },
    )
    hook.rerender({ columns: cols('name', 'basic', 'net', 'hra') })
    return { ...hook, onPreferencesChange, ids: () => hook.result.current.orderedColumns.map((c) => c.columnId) }
  }

  it('moves a column that arrived after the first render', () => {
    const { result, ids, onPreferencesChange } = late()
    expect(ids()).toEqual(['name', 'net', 'basic', 'hra'])
    act(() => result.current.reorderColumns('basic', 'net'))
    expect(ids()).toEqual(['name', 'basic', 'net', 'hra'])
    expect(onPreferencesChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ columnOrder: ['name', 'basic', 'net', 'hra'] }),
    )
  })

  it('moves a column onto one that arrived after the first render', () => {
    const { result, ids } = late()
    act(() => result.current.reorderColumns('name', 'hra'))
    expect(ids()).toEqual(['net', 'basic', 'hra', 'name'])
  })

  it('keeps the saved place of a column that is not shown now', () => {
    const { result, onPreferencesChange } = late({ columnOrder: ['name', 'bonus', 'net'] })
    act(() => result.current.reorderColumns('basic', 'net'))
    expect(onPreferencesChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ columnOrder: ['name', 'bonus', 'basic', 'net', 'hra'] }),
    )
  })

  it('leaves the order alone for a column it does not know', () => {
    const { result, ids, onPreferencesChange } = late()
    act(() => result.current.reorderColumns('gone', 'net'))
    expect(ids()).toEqual(['name', 'net', 'basic', 'hra'])
    expect(onPreferencesChange).not.toHaveBeenCalled()
  })

  it('gives the visible columns in the order shown', () => {
    const { result } = late({ columnOrder: ['hra', 'name', 'net'], hiddenColumnIds: ['net'] })
    expect(result.current.api.getVisibleColumnIds()).toEqual(['hra', 'name', 'basic'])
    act(() => result.current.reorderColumns('basic', 'hra'))
    expect(result.current.api.getVisibleColumnIds()).toEqual(['basic', 'hra', 'name'])
  })
})
