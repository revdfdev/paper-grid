import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PaperDonutChart } from '../charts/PaperDonutChart.js'
import { PaperLineChart } from '../charts/PaperLineChart.js'
import type { ColumnDef } from '../types.js'
import { ChartInsightsDialog } from './ChartInsightsDialog.js'
import { deriveAggregateFromRows } from './deriveFromRows.js'

interface Row {
  id: number
  name: string
}

const columns: ColumnDef<Row>[] = [{ columnId: 'name', name: 'Name', render: (r) => r.name }]

describe('insights dialog', () => {
  it('shows a failed query with Retry instead of the previous chart', async () => {
    const runQuery = vi.fn().mockRejectedValue(new Error('Aggregate endpoint is down'))
    render(<ChartInsightsDialog open onOpenChange={() => {}} columns={columns} runQuery={runQuery} insights={{}} />)
    expect(await screen.findByText('Aggregate endpoint is down')).toBeInTheDocument()

    runQuery.mockResolvedValueOnce({ buckets: [{ key: 'x', value: 1 }] })
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(screen.queryByText('Aggregate endpoint is down')).toBeNull())
    expect(runQuery).toHaveBeenCalledTimes(2)
  })
})

describe('insights dialog with no query to run', () => {
  const withNumber: ColumnDef<Row & { mrp: number }>[] = [
    { columnId: 'name', name: 'Name', render: (r) => r.name },
    { columnId: 'mrp', name: 'MRP', dataType: 'number', render: (r) => String(r.mrp) },
  ]

  it('drops the old error when the chart has nothing to query yet', async () => {
    const runQuery = vi.fn().mockRejectedValue(new Error('Aggregate endpoint is down'))
    render(<ChartInsightsDialog open onOpenChange={() => {}} columns={withNumber} runQuery={runQuery} insights={{}} />)
    await screen.findByText('Aggregate endpoint is down')

    fireEvent.click(screen.getByRole('button', { name: 'Curve' }))

    expect(screen.queryByText('Aggregate endpoint is down')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
  })

  it('stops loading when the chart has nothing to query yet', async () => {
    const runQuery = vi.fn().mockReturnValue(new Promise(() => {}))
    render(<ChartInsightsDialog open onOpenChange={() => {}} columns={withNumber} runQuery={runQuery} insights={{}} />)
    await screen.findByText('Loading…')

    fireEvent.click(screen.getByRole('button', { name: 'Curve' }))

    expect(screen.queryByText('Loading…')).toBeNull()
  })
})

describe('insights dialog with an empty result', () => {
  it('says there is nothing to show instead of drawing a zero', async () => {
    const runQuery = vi.fn().mockResolvedValue({ buckets: [] })
    render(<ChartInsightsDialog open onOpenChange={() => {}} columns={columns} runQuery={runQuery} insights={{}} />)

    expect(await screen.findByText('No values to show.')).toBeInTheDocument()
  })

  it('draws a curve from mean and spread when the backend sends no buckets', async () => {
    const numeric: ColumnDef<Row & { mrp: number }>[] = [
      { columnId: 'mrp', name: 'MRP', dataType: 'number', render: (r) => String(r.mrp) },
    ]
    const runQuery = vi.fn().mockResolvedValue({ buckets: [], mean: 50, stdDev: 10, sampleSize: 200 })
    render(<ChartInsightsDialog open onOpenChange={() => {}} columns={numeric} runQuery={runQuery} insights={{}} />)
    fireEvent.change(screen.getByLabelText('Show'), { target: { value: 'distribution:mrp' } })
    fireEvent.click(screen.getByRole('button', { name: 'Curve' }))

    expect(await screen.findByRole('img', { name: 'Distribution chart' })).toBeInTheDocument()
    expect(screen.queryByText('No values to show.')).toBeNull()
  })
})

describe('insights from rows', () => {
  interface Priced {
    id: number
    mrp: number | string | null
    kind: string
  }
  const priced: ColumnDef<Priced>[] = [
    { columnId: 'mrp', name: 'MRP', dataType: 'number', render: (r) => String(r.mrp) },
    { columnId: 'kind', name: 'Kind', dataType: 'category', render: (r) => r.kind },
  ]

  it('averages only the rows that have a number', () => {
    const rows: Priced[] = [
      { id: 1, mrp: 10, kind: 'a' },
      { id: 2, mrp: '', kind: 'a' },
      { id: 3, mrp: null, kind: 'a' },
      { id: 4, mrp: 30, kind: 'a' },
    ]
    expect(deriveAggregateFromRows(rows, priced, { metric: 'avg:mrp' }).buckets[0].value).toBe(20)
    expect(deriveAggregateFromRows(rows, priced, { metric: 'sum:mrp' }).buckets[0].value).toBe(40)
  })

  it('bins a distribution over the values, not from 0', () => {
    const rows: Priced[] = [500, 600, 700, 800, 1000, ''].map((mrp, i) => ({ id: i, mrp, kind: 'a' }))
    const result = deriveAggregateFromRows(rows, priced, { metric: 'distribution:mrp' })
    expect(result.sampleSize).toBe(5)
    expect(result.buckets[0].key).toBe((500).toLocaleString())
    expect(result.buckets.reduce((n, b) => n + b.value, 0)).toBe(5)
    expect(result.mean).toBe(720)
  })

  it('gives every bin its own label when the values span less than one per bin', () => {
    const rows: Priced[] = [1000, 1001, 1002, 1003].map((mrp, i) => ({ id: i, mrp, kind: 'a' }))
    const keys = deriveAggregateFromRows(rows, priced, { metric: 'distribution:mrp' }).buckets.map((b) => b.key)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys[0]).toBe((1000).toLocaleString())
  })

  it('gives an average of no numbers no value, grouped or not', () => {
    const rows: Priced[] = [
      { id: 1, mrp: '', kind: 'a' },
      { id: 2, mrp: null, kind: 'b' },
    ]
    expect(deriveAggregateFromRows(rows, priced, { metric: 'avg:mrp' }).buckets).toEqual([])
    expect(deriveAggregateFromRows(rows, priced, { metric: 'avg:mrp', groupBy: 'kind' }).buckets).toEqual([])
    expect(deriveAggregateFromRows(rows, priced, { metric: 'sum:mrp' }).buckets[0].value).toBe(0)
  })

  it('labels bins of values that differ by almost nothing on engines that cap decimals at 20', () => {
    // Older engines (Safari before ES2023) throw above 20 fraction digits.
    const original = Number.prototype.toLocaleString
    const capped = vi.spyOn(Number.prototype, 'toLocaleString').mockImplementation(function (
      this: number,
      locales?: Intl.LocalesArgument,
      options?: Intl.NumberFormatOptions,
    ) {
      if ((options?.maximumFractionDigits ?? 0) > 20) throw new RangeError('maximumFractionDigits value is out of range.')
      return original.call(this, locales, options)
    })
    const rows: Priced[] = [0, 1e-22].map((mrp, i) => ({ id: i, mrp, kind: 'a' }))

    expect(() => deriveAggregateFromRows(rows, priced, { metric: 'distribution:mrp' })).not.toThrow()
    capped.mockRestore()
  })
})

describe('chart rendering and hover geometry', () => {
  it('draws a closed ring path when a single donut slice is 100%', () => {
    const { container } = render(<PaperDonutChart buckets={[{ key: 'Only', value: 42 }]} />)
    const path = container.querySelector('svg path')
    expect(path).not.toBeNull()
    const d = path?.getAttribute('d') ?? ''
    expect(d.match(/A /g)?.length).toBe(4)
  })

  it('maps PaperLineChart hover relative to plot rect width rather than SVG width', () => {
    const { container } = render(
      <PaperLineChart
        buckets={[
          { key: 'Jan', value: 10 },
          { key: 'Feb', value: 20 },
          { key: 'Mar', value: 30 },
        ]}
      />,
    )
    const hitRect = container.querySelector('svg rect[fill="transparent"]')
    expect(hitRect).not.toBeNull()
    vi.spyOn(hitRect!, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 0,
      right: 300,
      bottom: 200,
      width: 200,
      height: 200,
      x: 100,
      y: 0,
      toJSON: () => {},
    })
    // Near the right edge of the plot rect (x=295 out of 100..300) -> should select the last bucket ('Mar').
    fireEvent.mouseMove(hitRect!, { clientX: 295, clientY: 50 })
    expect(screen.getByText('Value: 30')).toBeInTheDocument()
  })
})
