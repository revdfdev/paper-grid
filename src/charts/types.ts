import type { FilterValue } from '../types.js'

export interface DateRange {
  from: string
  to: string
}

/**
 * A generic group-by/metric query — any backend that can run a GROUP BY can
 * implement one endpoint that answers this, rather than one bespoke endpoint
 * per chart. `metric` is `"<aggregation>:<field>"`, e.g. `"sum:grand_total"`,
 * `"count:*"`, `"avg:total_days"`.
 */
export interface AggregateQuery {
  metric: string
  groupBy?: string
  dateRange?: DateRange
  filters?: Record<string, FilterValue>
}

export interface AggregateBucket {
  key: string
  value: number
}

export interface AggregateResult {
  buckets: AggregateBucket[]
  /** Present when the backend can supply them cheaply alongside the buckets —
   *  used by the bell-curve chart instead of re-deriving mean/stdDev client-side
   *  from a full row scan. */
  mean?: number
  stdDev?: number
  sampleSize?: number
}

export interface AggregateDataSource {
  fetchAggregate: (query: AggregateQuery) => Promise<AggregateResult>
}
