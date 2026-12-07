import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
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
