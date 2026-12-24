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

describe('controlled filters with an uncontrolled page', () => {
  it('goes back to page 1 when the parent changes the filters', () => {
    const rows = makeRows(30)
    const { rerender } = render(grid({ rows, filters: {} }))
    fireEvent.click(screen.getByLabelText('Next page'))
    fireEvent.click(screen.getByLabelText('Next page'))
    expect(screen.getByText('Row 21')).toBeInTheDocument()

    rerender(grid({ rows, filters: {} }))
    expect(screen.getByText('Row 21')).toBeInTheDocument()

    rerender(grid({ rows, filters: { name: 'Row 1' } }))
    expect(screen.getByText('Row 10')).toBeInTheDocument()
  })
})

function serverSource(totalCount: number) {
  const fetchPage = vi.fn(({ page, pageSize }: { page: number; pageSize: number }) =>
    Promise.resolve({
      items: Array.from({ length: pageSize }, (_, i) => ({ id: (page - 1) * pageSize + i + 1, name: `Item ${(page - 1) * pageSize + i + 1}` })),
      totalCount,
    }),
  )
  return { fetchPage }
}

describe('server mode', () => {
  it('fetches once, at page 1, when the sheet changes', async () => {
    const dataSource = serverSource(30)
    const sheets = [
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B' },
    ]
    const props = { columns, dataSource, getRowId: (r: Row) => r.id, sheets }
    const { rerender } = render(<PaperGrid<Row> {...props} activeSheet="a" />)
    await screen.findByText('Item 1')
    fireEvent.click(screen.getByLabelText('Next page'))
    await screen.findByText('Item 11')

    dataSource.fetchPage.mockClear()
    rerender(<PaperGrid<Row> {...props} activeSheet="b" />)
    await screen.findByText('Item 1')
    expect(dataSource.fetchPage).toHaveBeenCalledTimes(1)
    expect(dataSource.fetchPage).toHaveBeenCalledWith(expect.objectContaining({ page: 1, sheet: 'b' }))
  })

  it('keeps the shown rows numbered by their own page while the next page loads', async () => {
    let resolveNext: (value: { items: Row[]; totalCount: number }) => void = () => {}
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: makeRows(10), totalCount: 30 })
      .mockImplementationOnce(() => new Promise((resolve) => (resolveNext = resolve)))
    const { container } = render(
      <PaperGrid<Row> columns={columns} dataSource={{ fetchPage }} getRowId={(r) => r.id} showRowNumbers />,
    )
    await screen.findByText('Row 01')

    fireEvent.click(screen.getByLabelText('Next page'))
    const firstNumber = () => container.querySelector('tbody tr td')?.textContent
    expect(screen.getByText('Row 01')).toBeInTheDocument()
    expect(firstNumber()).toBe('1')

    await act(async () => resolveNext({ items: makeRows(20).slice(10), totalCount: 30 }))
    expect(firstNumber()).toBe('11')
  })
})

describe('single-select header cell', () => {
  it('is named for screen readers', () => {
    render(grid({ rowSelection: 'single' }))
    expect(screen.getByRole('columnheader', { name: 'Select' })).toBeInTheDocument()
  })
})

describe('uncontrolled page with an onPageChange listener', () => {
  it('is told about the reset to page 1 on a sheet change, once', () => {
    const onPageChange = vi.fn()
    const rows = makeRows(30)
    const sheets = [
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B' },
    ]
    const { rerender } = render(grid({ rows, sheets, activeSheet: 'a', onPageChange }))
    fireEvent.click(screen.getByLabelText('Next page'))
    expect(onPageChange).toHaveBeenLastCalledWith(2)

    onPageChange.mockClear()
    rerender(grid({ rows, sheets, activeSheet: 'b', onPageChange: vi.fn((p) => onPageChange(p)) }))
    expect(onPageChange).toHaveBeenCalledTimes(1)
    expect(onPageChange).toHaveBeenLastCalledWith(1)
    expect(screen.getByText('Row 01')).toBeInTheDocument()
  })
})

// jsdom has no layout, so these pin the classes the fit depends on; the demo and the apps show the result.
describe('fits a page that limits its height', () => {
  const rowsArea = (container: HTMLElement) => container.querySelector('table')!.parentElement as HTMLElement
  const frame = (container: HTMLElement) => rowsArea(container).parentElement!.parentElement as HTMLElement

  it('lets the rows scroll inside, down to a minimum height', () => {
    const { container } = render(grid({ rows: makeRows(10) }))
    expect(rowsArea(container)).toHaveClass('min-h-0', 'overflow-auto')
    expect(frame(container)).toHaveClass('min-h-80')
    expect(frame(container)).not.toHaveClass('shrink-0')
  })

  it('keeps a short table at its own height', () => {
    const { container } = render(grid({ rows: makeRows(4) }))
    expect(frame(container)).toHaveClass('shrink-0')
    expect(frame(container)).not.toHaveClass('min-h-80')
  })

  it('keeps its sticky cells below the page around it, and rows out of sight behind the heading', () => {
    const { container } = render(grid())
    expect(rowsArea(container)).toHaveClass('isolate')
    expect(container.querySelector('thead')).toHaveClass('sticky', 'bg-base-100')
  })

  it('draws the raised card itself, around the whole table', () => {
    const { container } = render(grid())
    expect(frame(container)).toHaveClass('isolate', 'border', 'bg-base-100', 'shadow-md')
    expect(frame(container)).toContainElement(screen.getByLabelText('Next page'))
  })

  it('leaves the card to the page when framed is false, and still stays below it', () => {
    const { container } = render(grid({ framed: false }))
    expect(frame(container)).toHaveClass('isolate')
    expect(frame(container)).not.toHaveClass('shadow-md')
    expect(frame(container)).not.toHaveClass('border')
  })

  it('hides the headings that scroll behind a pinned heading', () => {
    const { container } = render(
      grid({
        showRowNumbers: true,
        columns: columns.map((column, i) => (i === 0 ? { ...column, pinned: 'left' as const } : column)),
      }),
    )
    const pinned = [...container.querySelectorAll('thead tr:first-child th.sticky')]
    expect(pinned).toHaveLength(2)
    for (const cell of pinned) {
      expect(cell).toHaveClass('bg-base-100')
    }
  })

  it("uses the theme's own background for the whole table", () => {
    const { container } = render(grid({ framed: false, showRowNumbers: true }))
    expect(frame(container)).toHaveClass('bg-base-100')
    for (const cell of container.querySelectorAll('thead th')) expect(cell.className).not.toContain('bg-base-200')
  })

  it('shows a new page from its first row', () => {
    const { container } = render(grid({ rows: makeRows(30) }))
    rowsArea(container).scrollTop = 120
    fireEvent.click(screen.getByLabelText('Next page'))
    expect(rowsArea(container).scrollTop).toBe(0)
  })
})
