import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PaperGrid } from './PaperGrid.js'
import type { ColumnDef, PaperGridProps } from './types.js'

interface Row {
  id: number
  name: string
}

const columns: ColumnDef<Row>[] = [
  { columnId: 'name', name: 'Name', sortable: true, filter: { type: 'text' }, render: (r) => r.name },
]

function makeRows(count: number, from = 1): Row[] {
  return Array.from({ length: count }, (_, i) => ({ id: from + i, name: `Row ${String(from + i).padStart(2, '0')}` }))
}

function grid(props: Partial<PaperGridProps<Row>> = {}) {
  return <PaperGrid<Row> columns={columns} rows={makeRows(3)} getRowId={(r) => r.id} {...props} />
}

describe('column autosize', () => {
  const restore: Array<() => void> = []
  afterEach(() => restore.splice(0).forEach((undo) => undo()))

  function stubLayout() {
    let resize: () => void = () => {}
    const OriginalObserver = globalThis.ResizeObserver
    globalThis.ResizeObserver = class {
      constructor(callback: () => void) {
        resize = callback
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver
    restore.push(() => (globalThis.ResizeObserver = OriginalObserver))

    // A laid-out cell is at least as wide as its header; its content is 100px.
    const cellWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollWidth')
    Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
      configurable: true,
      get(this: HTMLElement) {
        if (this.tagName !== 'TD') return 0
        const th = this.closest('table')?.querySelector<HTMLElement>(`th[data-column-id]`)
        return Math.max(100, parseInt(th?.style.width ?? '0', 10) || 0)
      },
    })
    const rect = HTMLElement.prototype.getBoundingClientRect
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      const width = this.hasAttribute('data-cell-content') ? 100 : 0
      return { width, height: 0, top: 0, left: 0, right: width, bottom: 0, x: 0, y: 0, toJSON() {} } as DOMRect
    }
    restore.push(() => {
      if (cellWidth) Object.defineProperty(HTMLElement.prototype, 'scrollWidth', cellWidth)
      HTMLElement.prototype.getBoundingClientRect = rect
    })
    return () => act(() => resize())
  }

  it('measures without waiting for an unrelated re-render', () => {
    stubLayout()
    const { container } = render(grid())
    expect(container.querySelector<HTMLElement>('th[data-column-id="name"]')?.style.width).toBe('124px')
  })

  it('keeps the same width however often it re-measures', () => {
    const resize = stubLayout()
    const { container } = render(grid())
    resize()
    resize()
    resize()
    expect(container.querySelector<HTMLElement>('th[data-column-id="name"]')?.style.width).toBe('124px')
  })

  it('survives column ids that are not valid in a CSS selector', () => {
    const odd: ColumnDef<Row>[] = [{ columnId: 'a"b\\c', name: 'Odd', render: (r) => r.name }]
    const { rerender } = render(<PaperGrid<Row> columns={odd} rows={makeRows(2)} getRowId={(r) => r.id} />)
    rerender(<PaperGrid<Row> columns={odd} rows={makeRows(2)} getRowId={(r) => r.id} />)
    expect(screen.getByText('Row 01')).toBeInTheDocument()
  })
})

describe('page past the end', () => {
  it('moves to the last page when the rows shrink (uncontrolled)', () => {
    const { rerender } = render(grid({ rows: makeRows(30) }))
    fireEvent.click(screen.getByLabelText('Next page'))
    fireEvent.click(screen.getByLabelText('Next page'))
    rerender(grid({ rows: makeRows(15) }))
    expect(screen.getByText('Row 11')).toBeInTheDocument()
    expect(screen.getByText('11-15 of 15')).toBeInTheDocument()
  })

  it('asks the parent for the last page (controlled), but not while loading', () => {
    const onPageChange = vi.fn()
    const { rerender } = render(grid({ rows: [], isLoading: true, page: 3, onPageChange }))
    expect(onPageChange).not.toHaveBeenCalled()
    rerender(grid({ rows: makeRows(15), page: 3, onPageChange }))
    expect(onPageChange).toHaveBeenLastCalledWith(2)
  })

  it('server mode: fetches the last page when the requested one is past the end', async () => {
    const fetchPage = vi.fn(({ page }: { page: number }) =>
      Promise.resolve(page === 3 ? { items: [], totalCount: 15 } : { items: makeRows(5, 11), totalCount: 15 }),
    )
    function Parent() {
      const [page, setPage] = useState(3)
      return <PaperGrid<Row> columns={columns} dataSource={{ fetchPage }} getRowId={(r) => r.id} page={page} onPageChange={setPage} />
    }
    render(<Parent />)
    expect(await screen.findByText('Row 11')).toBeInTheDocument()
    expect(fetchPage).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }))
  })
})

describe('selection', () => {
  it('drops selected rows that are no longer in the rows', () => {
    const onSelectionChange = vi.fn()
    const { rerender } = render(grid({ rowSelection: 'single', onSelectionChange }))
    fireEvent.click(screen.getAllByLabelText('Select row')[1])
    expect(screen.getByText(/1 selected/)).toBeInTheDocument()

    rerender(grid({ rowSelection: 'single', onSelectionChange, rows: [makeRows(3)[0], makeRows(3)[2]] }))
    expect(onSelectionChange).toHaveBeenLastCalledWith([], [])
    expect(screen.queryByText(/selected/)).toBeNull()
  })

  it('server mode: actions get the selected rows from every page', async () => {
    const fetchPage = vi.fn(({ page }: { page: number }) => Promise.resolve({ items: makeRows(10, (page - 1) * 10 + 1), totalCount: 20 }))
    const onClick = vi.fn()
    render(
      <PaperGrid<Row>
        columns={columns}
        dataSource={{ fetchPage }}
        getRowId={(r) => r.id}
        rowSelection="multi"
        rowActions={[{ id: 'act', label: 'Act', icon: null, onClick }]}
      />,
    )
    await screen.findByText('Row 01')
    fireEvent.click(screen.getAllByLabelText('Select row')[0])
    fireEvent.click(screen.getByLabelText('Next page'))
    await screen.findByText('Row 11')
    fireEvent.click(screen.getAllByLabelText('Select row')[0])

    fireEvent.click(screen.getByRole('button', { name: 'Act' }))
    expect(onClick).toHaveBeenLastCalledWith([makeRows(1, 1)[0], makeRows(1, 11)[0]])
  })
})

describe('server search', () => {
  it('sends one request after typing stops', async () => {
    const fetchPage = vi.fn(() => Promise.resolve({ items: makeRows(3), totalCount: 3 }))
    render(<PaperGrid<Row> columns={columns} dataSource={{ fetchPage }} getRowId={(r) => r.id} />)
    await screen.findByText('Row 01')
    fetchPage.mockClear()

    const search = screen.getByLabelText('Search rows')
    fireEvent.change(search, { target: { value: 'R' } })
    fireEvent.change(search, { target: { value: 'Ro' } })
    fireEvent.change(search, { target: { value: 'Row' } })
    expect(fetchPage).not.toHaveBeenCalled()

    await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(1))
    expect(fetchPage).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'Row', page: 1 }))
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(fetchPage).toHaveBeenCalledTimes(1)
  })
})

describe('footer on error', () => {
  it('hides the old count and range when a server reload fails', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: makeRows(10), totalCount: 42 })
      .mockRejectedValueOnce(new Error('Server down'))
    render(
      <PaperGrid<Row>
        columns={columns}
        dataSource={{ fetchPage }}
        getRowId={(r) => r.id}
        entityLabelPlural="vouchers"
      />,
    )
    await screen.findByText('1-10 of 42')

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await screen.findByText('Server down')

    expect(screen.queryByText(/of 42/)).toBeNull()
    expect(screen.queryByText('42 vouchers')).toBeNull()
  })
})

describe('changes the parent refuses', () => {
  // Separate user events run in separate tasks; this lets the one before finish first.
  const nextEvent = () => act(async () => {})

  it('does not carry a refused selection into the next one', async () => {
    const onSelectionChange = vi.fn()
    // The parent allows one selected row and ignores every change after that.
    render(grid({ rowSelection: 'multi', selectedRowIds: [1], onSelectionChange }))
    const rowBoxes = screen.getAllByLabelText('Select row')

    fireEvent.click(rowBoxes[1])
    await nextEvent()
    fireEvent.click(rowBoxes[2])

    expect(onSelectionChange).toHaveBeenLastCalledWith([1, 3], expect.any(Array))
  })

  it('does not carry a refused filter into the next one', async () => {
    interface Coded extends Row {
      code: string
    }
    const coded: ColumnDef<Coded>[] = [
      { columnId: 'name', name: 'Name', filter: { type: 'text' }, render: (r) => r.name },
      { columnId: 'code', name: 'Code', filter: { type: 'text' }, render: (r) => r.code },
    ]
    const onFiltersChange = vi.fn()
    render(
      <PaperGrid<Coded>
        columns={coded}
        rows={makeRows(3).map((r) => ({ ...r, code: `C${r.id}` }))}
        getRowId={(r) => r.id}
        filters={{}}
        onFiltersChange={onFiltersChange}
      />,
    )

    fireEvent.change(screen.getByPlaceholderText('Filter Name'), { target: { value: 'a' } })
    await nextEvent()
    fireEvent.change(screen.getByPlaceholderText('Filter Code'), { target: { value: 'b' } })

    expect(onFiltersChange).toHaveBeenLastCalledWith({ code: 'b' })
  })
})

describe('client mode before the data is there', () => {
  it('keeps a restored page and selection while rows are still empty', () => {
    const onPageChange = vi.fn()
    const onSelectionChange = vi.fn()
    const props = { rowSelection: 'multi' as const, page: 4, selectedRowIds: [35], onPageChange, onSelectionChange }
    const { rerender } = render(grid({ ...props, rows: [] }))
    rerender(grid({ ...props, rows: makeRows(40) }))

    expect(onPageChange).not.toHaveBeenCalled()
    expect(onSelectionChange).not.toHaveBeenCalled()
  })

  it('keeps a restored page and selection while the grid shows an error', () => {
    const onPageChange = vi.fn()
    const onSelectionChange = vi.fn()
    const props = { rowSelection: 'multi' as const, page: 4, selectedRowIds: [35], onPageChange, onSelectionChange }
    const { rerender } = render(grid({ ...props, rows: makeRows(40) }))
    rerender(grid({ ...props, rows: [], isError: true, error: new Error('down') }))

    expect(onPageChange).not.toHaveBeenCalled()
    expect(onSelectionChange).not.toHaveBeenCalled()
  })

  it('clears the selection when every loaded row is deleted', () => {
    const onSelectionChange = vi.fn()
    const props = { rowSelection: 'multi' as const, selectedRowIds: [2], onSelectionChange }
    const { rerender } = render(grid({ ...props, rows: makeRows(3) }))
    rerender(grid({ ...props, rows: [] }))

    expect(onSelectionChange).toHaveBeenLastCalledWith([], [])
  })
})

describe('server page past the end that cannot move', () => {
  it('drops the old rows and total when the parent keeps the page', async () => {
    const first = vi.fn().mockResolvedValue({ items: makeRows(10, 91), totalCount: 100 })
    const afterDelete = vi.fn().mockResolvedValue({ items: [], totalCount: 30 })
    const props = { columns, getRowId: (r: Row) => r.id, page: 10 }
    const { rerender } = render(<PaperGrid<Row> {...props} dataSource={{ fetchPage: first }} />)
    await screen.findByText('Row 91')

    rerender(<PaperGrid<Row> {...props} dataSource={{ fetchPage: afterDelete }} />)
    await waitFor(() => expect(afterDelete).toHaveBeenCalled())

    await waitFor(() => expect(screen.queryByText('Row 91')).toBeNull())
    expect(screen.queryByText(/of 100/)).toBeNull()
  })
})

describe('page size changed by the parent', () => {
  it('fetches page 1, not the old page, for an uncontrolled page', async () => {
    const fetchPage = vi.fn().mockImplementation(async ({ page }: { page: number }) => ({
      items: makeRows(10, (page - 1) * 10 + 1),
      totalCount: 300,
    }))
    const props = { columns, getRowId: (r: Row) => r.id, dataSource: { fetchPage } }
    const { rerender } = render(<PaperGrid<Row> {...props} pageSize={10} />)
    await screen.findByText('Row 01')
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await screen.findByText('Row 11')
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await screen.findByText('Row 21')
    fetchPage.mockClear()

    rerender(<PaperGrid<Row> {...props} pageSize={50} />)
    await waitFor(() => expect(fetchPage).toHaveBeenCalled())

    expect(fetchPage.mock.calls.map(([p]) => p.page)).toEqual([1])
  })

  it('tells a controlled page to go to 1', () => {
    const onPageChange = vi.fn()
    const props = { rows: makeRows(200), page: 3, onPageChange }
    const { rerender } = render(grid({ ...props, pageSize: 10 }))
    rerender(grid({ ...props, pageSize: 50 }))

    expect(onPageChange).toHaveBeenCalledTimes(1)
    expect(onPageChange).toHaveBeenCalledWith(1)
  })

  it('resets once when the grid’s own picker changes it', () => {
    const onPageChange = vi.fn()
    function Parent() {
      const [page, setPage] = useState(3)
      const [pageSize, setPageSize] = useState(10)
      return grid({
        rows: makeRows(200),
        page,
        pageSize,
        onPageChange: (p) => {
          onPageChange(p)
          setPage(p)
        },
        onPageSizeChange: setPageSize,
      })
    }
    render(<Parent />)
    fireEvent.change(screen.getByLabelText('Rows per page'), { target: { value: '50' } })

    expect(onPageChange.mock.calls).toEqual([[1]])
  })
})

describe('server fetches that should not wait', () => {
  const kinded: ColumnDef<Row>[] = [
    ...columns,
    { columnId: 'kind', name: 'Kind', filter: { type: 'multiSelect', options: [{ label: 'A', value: 'a' }] }, render: () => 'a' },
  ]

  async function loaded(filters: Record<string, string | string[]>) {
    const fetchPage = vi.fn(() => Promise.resolve({ items: makeRows(3), totalCount: 3 }))
    const props = { columns: kinded, getRowId: (r: Row) => r.id, dataSource: { fetchPage }, onFiltersChange: () => {} }
    const view = render(<PaperGrid<Row> {...props} filters={filters} />)
    await screen.findByText('Row 01')
    fetchPage.mockClear()
    return { fetchPage, rerender: (next: typeof filters) => view.rerender(<PaperGrid<Row> {...props} filters={next} />) }
  }

  it('fetches a checkbox filter change at once', async () => {
    const { fetchPage, rerender } = await loaded({})
    rerender({ kind: ['a'] })
    await act(async () => {})

    expect(fetchPage).toHaveBeenCalledWith(expect.objectContaining({ filters: { kind: ['a'] } }))
  })

  it('fetches a cleared text filter at once', async () => {
    const { fetchPage, rerender } = await loaded({ name: 'Row' })
    rerender({})
    await act(async () => {})

    expect(fetchPage).toHaveBeenCalledWith(expect.objectContaining({ filters: {} }))
  })

  it('ignores a page fetch that lands while search is waiting', async () => {
    let finishPage2: (value: { items: Row[]; totalCount: number }) => void = () => {}
    const fetchPage = vi.fn(({ page }: { page: number }) =>
      page === 2
        ? new Promise<{ items: Row[]; totalCount: number }>((resolve) => (finishPage2 = resolve))
        : Promise.resolve({ items: makeRows(10), totalCount: 100 }),
    )
    render(<PaperGrid<Row> columns={columns} dataSource={{ fetchPage }} getRowId={(r) => r.id} />)
    await screen.findByText('Row 01')

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    fireEvent.change(screen.getByLabelText('Search rows'), { target: { value: 'Row' } })
    await act(async () => finishPage2({ items: makeRows(10, 11), totalCount: 100 }))

    expect(screen.queryByText('Row 11')).toBeNull()
  })
})

describe('server fetch on parent re-render', () => {
  async function loaded() {
    const fetchPage = vi.fn(() => Promise.resolve({ items: makeRows(3), totalCount: 3 }))
    const dataSource = { fetchPage }
    const view = (filters: Record<string, string>) => (
      <PaperGrid<Row>
        columns={columns}
        getRowId={(r) => r.id}
        dataSource={dataSource}
        filters={{ ...filters }}
        onFiltersChange={() => {}}
        onPageChange={() => {}}
      />
    )
    const { rerender } = render(view({}))
    await screen.findByText('Row 01')
    fetchPage.mockClear()
    return { fetchPage, rerender: (filters: Record<string, string>) => rerender(view(filters)) }
  }

  it('does not fetch again for new but equal filters and callbacks', async () => {
    const { fetchPage, rerender } = await loaded()
    rerender({})
    await act(async () => {})

    expect(fetchPage).not.toHaveBeenCalled()
  })

  it('still fetches when the filters really change', async () => {
    const { fetchPage, rerender } = await loaded()
    rerender({ name: '' })
    rerender({ name: 'Row' })

    await waitFor(() => expect(fetchPage).toHaveBeenCalledWith(expect.objectContaining({ filters: { name: 'Row' } })))
  })

  it('does not fetch again for a new inline onPageChange alone', async () => {
    const fetchPage = vi.fn(() => Promise.resolve({ items: makeRows(3), totalCount: 3 }))
    const dataSource = { fetchPage }
    const view = () => (
      <PaperGrid<Row> columns={columns} getRowId={(r) => r.id} dataSource={dataSource} onPageChange={() => {}} />
    )
    const { rerender } = render(view())
    await screen.findByText('Row 01')
    fetchPage.mockClear()

    rerender(view())
    await act(async () => {})

    expect(fetchPage).not.toHaveBeenCalled()
  })
})

describe('footer range past the last page', () => {
  it('shows an empty range, not a backwards one', async () => {
    const fetchPage = vi.fn().mockResolvedValue({ items: [], totalCount: 30 })
    render(<PaperGrid<Row> columns={columns} getRowId={(r) => r.id} page={10} dataSource={{ fetchPage }} />)

    expect(await screen.findByText('0 of 30')).toBeInTheDocument()
    expect(screen.queryByText(/91-30/)).toBeNull()
  })
})

describe('client selection pruning runs when rows change', () => {
  it('keeps a selected id the rows do not have yet', () => {
    const onSelectionChange = vi.fn()
    const props = { rowSelection: 'multi' as const, rows: makeRows(3), onSelectionChange }
    const { rerender } = render(grid({ ...props, selectedRowIds: [1] }))
    rerender(grid({ ...props, selectedRowIds: [1, 99] }))

    expect(onSelectionChange).not.toHaveBeenCalled()
  })

  it('does not loop when the parent keeps a stale id in a new array each render', () => {
    const onSelectionChange = vi.fn()
    function Parent() {
      const [renders, setRenders] = useState(0)
      return grid({
        rowSelection: 'multi',
        rows: makeRows(3),
        selectedRowIds: [1, 99].slice(),
        onSelectionChange: (ids) => {
          onSelectionChange(ids)
          if (renders < 50) setRenders((n) => n + 1)
        },
      })
    }
    render(<Parent />)

    expect(onSelectionChange.mock.calls.length).toBeLessThanOrEqual(1)
  })
})

describe('page size picker with a parent that applies the page later', () => {
  it('asks for page 1 once', async () => {
    const onPageChange = vi.fn()
    function Parent() {
      const [page, setPage] = useState(3)
      const [pageSize, setPageSize] = useState(10)
      return grid({
        rows: makeRows(200),
        page,
        pageSize,
        onPageChange: (p) => {
          onPageChange(p)
          // Like a router: the new page arrives after the current render.
          setTimeout(() => setPage(p), 0)
        },
        onPageSizeChange: setPageSize,
      })
    }
    render(<Parent />)
    fireEvent.change(screen.getByLabelText('Rows per page'), { target: { value: '50' } })
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))

    expect(onPageChange.mock.calls).toEqual([[1]])
  })
})

describe('text filter set by the parent', () => {
  it('fetches at once, without the typing wait', async () => {
    const fetchPage = vi.fn(() => Promise.resolve({ items: makeRows(3), totalCount: 3 }))
    const props = { columns, getRowId: (r: Row) => r.id, dataSource: { fetchPage }, onFiltersChange: () => {} }
    const { rerender } = render(<PaperGrid<Row> {...props} filters={{}} />)
    await screen.findByText('Row 01')
    fetchPage.mockClear()

    rerender(<PaperGrid<Row> {...props} filters={{ name: 'Acme' }} />)
    await act(async () => {})

    expect(fetchPage).toHaveBeenCalledWith(expect.objectContaining({ filters: { name: 'Acme' } }))
  })
})
