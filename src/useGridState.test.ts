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
