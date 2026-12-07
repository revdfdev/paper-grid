import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PaperGrid } from './PaperGrid.js'
import type { ColumnDef, PaperGridProps, RowSelectionMode } from './types.js'

interface Row {
  id: number
  name: string
}

const columns: ColumnDef<Row>[] = [
  { columnId: 'name', name: 'Name', sortable: true, filter: { type: 'text' }, render: (r) => r.name },
]

function makeRows(count: number): Row[] {
  return Array.from({ length: count }, (_, i) => ({ id: i + 1, name: `Row ${String(i + 1).padStart(2, '0')}` }))
}

function grid(props: Partial<PaperGridProps<Row>> = {}) {
  return <PaperGrid<Row> columns={columns} rows={makeRows(3)} getRowId={(r) => r.id} {...props} />
}

function cellCounts(container: HTMLElement) {
  const [head, filter] = Array.from(container.querySelectorAll('thead tr'))
  const body = container.querySelector('tbody tr')
  return { head: head.children.length, filter: filter.children.length, body: body?.children.length }
}

describe('header cells line up with the body', () => {
  for (const mode of ['none', 'single', 'multi'] as RowSelectionMode[]) {
    for (const showRowNumbers of [false, true]) {
      it(`rowSelection=${mode}, showRowNumbers=${showRowNumbers}`, () => {
        const { container } = render(grid({ rowSelection: mode, showRowNumbers }))
        const counts = cellCounts(container)
        expect(counts.head).toBe(counts.body)
        expect(counts.filter).toBe(counts.body)
      })
    }
  }
})

describe('select all on the page', () => {
  it('selects, then deselects, every row (uncontrolled)', () => {
    const onSelectionChange = vi.fn()
    render(grid({ rowSelection: 'multi', onSelectionChange }))
    const selectAll = screen.getByLabelText('Select all rows')

    fireEvent.click(selectAll)
    expect(onSelectionChange).toHaveBeenLastCalledWith([1, 2, 3], makeRows(3))

    fireEvent.click(selectAll)
    expect(onSelectionChange).toHaveBeenLastCalledWith([], [])
  })

  it('reports every row in one change (controlled)', () => {
    const onSelectionChange = vi.fn()
    render(grid({ rowSelection: 'multi', selectedRowIds: [2], onSelectionChange }))

    fireEvent.click(screen.getByLabelText('Select all rows'))
    expect(onSelectionChange).toHaveBeenCalledTimes(1)
    expect(onSelectionChange).toHaveBeenLastCalledWith([2, 1, 3], expect.any(Array))
  })
})

describe('controlled page', () => {
  const rows = makeRows(30)

  it('stays put when the parent re-renders with equal inline filters', () => {
    const onPageChange = vi.fn()
    const { rerender } = render(grid({ rows, page: 3, onPageChange, filters: {} }))
    rerender(grid({ rows, page: 3, onPageChange, filters: {} }))
    rerender(grid({ rows, page: 3, onPageChange, filters: {} }))
    expect(onPageChange).not.toHaveBeenCalled()
  })

  it('goes back to page 1 on sort, search and filter', () => {
    const onPageChange = vi.fn()
    render(grid({ rows, page: 3, onPageChange, onFiltersChange: () => {}, filters: {} }))

    fireEvent.click(screen.getByRole('button', { name: /^Name/ }))
    expect(onPageChange).toHaveBeenLastCalledWith(1)

    onPageChange.mockClear()
    fireEvent.change(screen.getByLabelText('Search rows'), { target: { value: 'Row' } })
    expect(onPageChange).toHaveBeenLastCalledWith(1)

    onPageChange.mockClear()
    fireEvent.change(screen.getByPlaceholderText('Filter Name'), { target: { value: '1' } })
    expect(onPageChange).toHaveBeenLastCalledWith(1)
  })

  it('goes back to page 1 when the sheet changes', () => {
    const onPageChange = vi.fn()
    const sheets = [
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B' },
    ]
    const { rerender } = render(grid({ rows, page: 3, onPageChange, sheets, activeSheet: 'a' }))
    rerender(grid({ rows, page: 3, onPageChange, sheets, activeSheet: 'a' }))
    expect(onPageChange).not.toHaveBeenCalled()
    rerender(grid({ rows, page: 3, onPageChange, sheets, activeSheet: 'b' }))
    expect(onPageChange).toHaveBeenLastCalledWith(1)
  })
})

describe('uncontrolled page', () => {
  it('returns to the first page after a sort', () => {
    render(grid({ rows: makeRows(30) }))
    fireEvent.click(screen.getByLabelText('Next page'))
    expect(screen.getByText('Row 11')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Name/ }))
    expect(screen.getByText('Row 01')).toBeInTheDocument()
  })
})

describe('loading', () => {
  it('shows skeleton rows under the header on first load', () => {
    const { container } = render(grid({ rows: [], isLoading: true, defaultPageSize: 25 }))
    const bodyRows = container.querySelectorAll('tbody tr')
    expect(bodyRows).toHaveLength(10)
    expect(bodyRows[0].querySelector('.skeleton')).not.toBeNull()
    expect(screen.getByRole('button', { name: /^Name/ })).toBeInTheDocument()
  })

  it('uses the page size when it is under 10', () => {
    const { container } = render(grid({ rows: [], isLoading: true, defaultPageSize: 5, pageSizeOptions: [5, 10] }))
    expect(container.querySelectorAll('tbody tr')).toHaveLength(5)
  })

  it('keeps rows and shows a progress bar while refetching', () => {
    render(grid({ isFetching: true }))
    expect(screen.getByText('Row 01')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Refreshing' })).toBeInTheDocument()
  })

  it('shows no progress bar when idle', () => {
    render(grid())
    expect(screen.queryByRole('progressbar')).toBeNull()
  })

  it('server mode: a reload with rows on screen shows the bar, not skeletons', async () => {
    let resolveSecond: (value: { items: Row[]; totalCount: number }) => void = () => {}
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: makeRows(3), totalCount: 3 })
      .mockImplementationOnce(() => new Promise((resolve) => (resolveSecond = resolve)))
    const { container } = render(
      <PaperGrid<Row> columns={columns} dataSource={{ fetchPage }} getRowId={(r) => r.id} />,
    )
    expect(await screen.findByText('Row 01')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Name/ }))
    expect(screen.getByText('Row 01')).toBeInTheDocument()
    expect(container.querySelector('tbody .skeleton')).toBeNull()
    expect(screen.getByRole('progressbar', { name: 'Refreshing' })).toBeInTheDocument()

    await act(async () => resolveSecond({ items: makeRows(3), totalCount: 3 }))
    expect(screen.queryByRole('progressbar')).toBeNull()
  })
})
