import * as Dialog from '@radix-ui/react-dialog'
import { useEffect, useState } from 'react'
import { PaperBarChart } from '../charts/PaperBarChart.js'
import { PaperBellCurveChart } from '../charts/PaperBellCurveChart.js'
import { PaperDonutChart } from '../charts/PaperDonutChart.js'
import { PaperLineChart } from '../charts/PaperLineChart.js'
import { PaperStatTile } from '../charts/PaperStatTile.js'
import type { AggregateQuery, AggregateResult } from '../charts/types.js'
import type { ColumnDef, FilterValue } from '../types.js'
import { ChartFilterBar } from './ChartFilterBar.js'
import type { ChartKind, InsightsConfig, SavedChartConfig } from './types.js'

type MetricAgg = 'count' | 'sum' | 'avg' | 'distribution'

const KIND_LABELS: Record<ChartKind, string> = {
  bar: 'Bar',
  barHorizontal: 'Bar (horizontal)',
  line: 'Line',
  donut: 'Donut',
  bellCurve: 'Curve',
  stat: 'Stat',
}

/** The user picks a metric, a breakdown, and a chart type — there's no preset list to choose from instead. */
export function ChartInsightsDialog<T>({
  open,
  onOpenChange,
  columns,
  runQuery,
  insights,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  columns: ColumnDef<T>[]
  runQuery: (query: AggregateQuery) => Promise<AggregateResult>
  insights: InsightsConfig
}) {
  const numericColumns = columns.filter((c) => c.dataType === 'number')
  const dimensionColumns = columns.filter(
    (c) => c.dataType === 'category' || c.dataType === 'date' || c.filter?.type === 'multiSelect',
  )

  const [agg, setAgg] = useState<MetricAgg>('count')
  const [metricField, setMetricField] = useState<string | undefined>(undefined)
  const [groupByField, setGroupByField] = useState<string | undefined>(dimensionColumns[0]?.columnId)
  const [kind, setKind] = useState<ChartKind>('bar')
  const [filters, setFilters] = useState<Record<string, FilterValue>>({})
  const [result, setResult] = useState<AggregateResult | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [queryError, setQueryError] = useState<unknown>(null)
  const [attempt, setAttempt] = useState(0)
  const [destinationId, setDestinationId] = useState<string | undefined>(insights.destinations?.[0]?.id)

  const kindOptions: ChartKind[] =
    agg === 'distribution'
      ? ['bellCurve', 'bar']
      : [
          'bar',
          'barHorizontal',
          'line',
          'donut',
          ...(!groupByField ? (['stat'] as const) : []),
          ...(numericColumns.length > 0 ? (['bellCurve'] as const) : []),
        ]

  useEffect(() => {
    setKind((current) => (kindOptions.includes(current) ? current : kindOptions[0]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agg, groupByField])

  const canBuild = agg === 'count' || Boolean(metricField)
  const query: AggregateQuery | null = !canBuild
    ? null
    : agg === 'distribution'
      ? { metric: `distribution:${metricField}`, filters }
      : { metric: agg === 'count' ? 'count:*' : `${agg}:${metricField}`, groupBy: groupByField, filters }

  useEffect(() => {
    if (!open || !query) {
      setResult(null)
      setQueryError(null)
      setIsLoading(false)
      return
    }
    let cancelled = false
    setIsLoading(true)
    setQueryError(null)
    runQuery(query)
      .then((r) => {
        if (!cancelled) setResult(r)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setResult(null)
        setQueryError(err)
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, agg, metricField, groupByField, filters, canBuild, attempt])

  const handleShowChange = (value: string) => {
    if (value === 'count') {
      setAgg('count')
      setMetricField(undefined)
      return
    }
    const [nextAgg, field] = value.split(':') as [MetricAgg, string]
    setAgg(nextAgg)
    setMetricField(field)
  }

  const handleFilterChange = (columnId: string, value: FilterValue) => {
    setFilters((current) => ({ ...current, [columnId]: value }))
  }

  const metricColumn = numericColumns.find((c) => c.columnId === metricField)
  const groupColumn = dimensionColumns.find((c) => c.columnId === groupByField)

  const title =
    agg === 'distribution'
      ? `${metricColumn?.name ?? 'Value'} distribution`
      : agg === 'count'
        ? groupColumn
          ? `Count by ${groupColumn.name}`
          : 'Count of rows'
        : `${agg === 'sum' ? 'Sum' : 'Average'} of ${metricColumn?.name ?? ''}${groupColumn ? ` by ${groupColumn.name}` : ''}`

  // A curve can be drawn from mean and spread alone; every other chart needs buckets.
  const nothingToDraw =
    result !== null && result.buckets.length === 0 && !(kind === 'bellCurve' && (result.sampleSize ?? 0) > 0)

  const handleSave = () => {
    if (!query) return
    const config: SavedChartConfig = { title, kind, query }
    insights.onSaveChart?.(config, destinationId)
  }

  const showValue = agg === 'count' ? 'count' : `${agg}:${metricField ?? ''}`

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex h-[min(640px,90vh)] w-[min(900px,94vw)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-base-300 bg-base-100 shadow-2xl">
          <div className="flex items-center justify-between border-b border-base-300 px-5 py-3">
            <Dialog.Title className="text-sm font-semibold text-base-content">Build a chart</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="btn btn-ghost btn-xs btn-square" aria-label="Close">
                ×
              </button>
            </Dialog.Close>
          </div>

          <div className="flex flex-1 flex-col overflow-hidden sm:flex-row">
            <div className="flex shrink-0 flex-col gap-4 overflow-y-auto border-b border-base-300 p-4 sm:w-64 sm:border-b-0 sm:border-r">
              <label className="flex flex-col gap-1 text-xs font-medium text-base-content/60">
                Show
                <select
                  value={showValue}
                  onChange={(event) => handleShowChange(event.target.value)}
                  className="select select-bordered select-sm"
                >
                  <option value="count">Count of rows</option>
                  {numericColumns.map((c) => (
                    <optgroup key={c.columnId} label={c.name}>
                      <option value={`sum:${c.columnId}`}>Sum of {c.name}</option>
                      <option value={`avg:${c.columnId}`}>Average of {c.name}</option>
                      <option value={`distribution:${c.columnId}`}>Distribution of {c.name}</option>
                    </optgroup>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-base-content/60">
                Grouped by
                <select
                  value={groupByField ?? ''}
                  onChange={(event) => setGroupByField(event.target.value || undefined)}
                  disabled={agg === 'distribution'}
                  className="select select-bordered select-sm"
                >
                  <option value="">No breakdown</option>
                  {dimensionColumns.map((c) => (
                    <option key={c.columnId} value={c.columnId}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-base-content/60">Show as</span>
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-base-200 p-1">
                  {kindOptions.map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setKind(k)
                        if (k === 'bellCurve' && agg !== 'distribution') setAgg('distribution')
                        else if (k !== 'bellCurve' && agg === 'distribution') setAgg('avg')
                      }}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                        kind === k ? 'bg-base-100 text-base-content shadow-sm' : 'text-base-content/60'
                      }`}
                    >
                      {KIND_LABELS[k]}
                    </button>
                  ))}
                </div>
              </div>

              <ChartFilterBar columns={columns} filters={filters} onFilterChange={handleFilterChange} />
            </div>

            <div className="flex flex-1 flex-col overflow-y-auto p-5">
              {isLoading ? (
                <div className="flex flex-1 items-center justify-center text-sm text-base-content/50">
                  <span className="loading loading-spinner loading-sm mr-2" /> Loading…
                </div>
              ) : queryError ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 text-sm text-error">
                  <span>
                    {queryError instanceof Error && queryError.message ? queryError.message : 'Could not load the chart.'}
                  </span>
                  <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn btn-outline btn-xs">
                    Retry
                  </button>
                </div>
              ) : nothingToDraw ? (
                <div className="flex flex-1 items-center justify-center text-sm text-base-content/50">
                  No values to show.
                </div>
              ) : result ? (
                <>
                  <h3 className="mb-3 text-sm font-semibold text-base-content">{title}</h3>
                  {kind === 'bar' ? <PaperBarChart buckets={result.buckets} /> : null}
                  {kind === 'barHorizontal' ? (
                    <PaperBarChart buckets={result.buckets} orientation="horizontal" />
                  ) : null}
                  {kind === 'line' ? <PaperLineChart buckets={result.buckets} areaFill /> : null}
                  {kind === 'bellCurve' ? (
                    <PaperBellCurveChart
                      mean={result.mean ?? 0}
                      stdDev={result.stdDev ?? 1}
                      sampleSize={result.sampleSize}
                      histogram={result.buckets}
                    />
                  ) : null}
                  {kind === 'donut' ? <PaperDonutChart buckets={result.buckets} /> : null}
                  {kind === 'stat' ? (
                    <PaperStatTile
                      label={title}
                      value={result.buckets.reduce((sum, b) => sum + b.value, 0)}
                    />
                  ) : null}
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center text-sm text-base-content/50">
                  Pick a metric to preview.
                </div>
              )}
            </div>
          </div>

          {insights.onSaveChart ? (
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-base-300 px-5 py-3">
              {insights.destinations && insights.destinations.length > 0 ? (
                <select
                  value={destinationId}
                  onChange={(event) => setDestinationId(event.target.value)}
                  className="select select-bordered select-sm"
                  aria-label="Save to"
                >
                  {insights.destinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      Save to: {d.label}
                    </option>
                  ))}
                </select>
              ) : null}
              <button type="button" onClick={handleSave} disabled={!query} className="btn btn-primary btn-sm">
                Save
              </button>
            </div>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
