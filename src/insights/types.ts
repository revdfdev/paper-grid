import type { AggregateDataSource, AggregateQuery } from '../charts/types.js'
import type { SaveDestination } from '../types.js'

export type ChartKind = 'bar' | 'barHorizontal' | 'line' | 'bellCurve' | 'donut' | 'stat'

/** A chart the user built and saved — the query (metric, group-by, filters) travels with it. */
export interface SavedChartConfig {
  title: string
  kind: ChartKind
  query: AggregateQuery
}

export interface InsightsConfig {
  /**
   * Runs the builder's query against the whole backend dataset, not just the
   * loaded page — required when the grid itself is in server `dataSource`
   * (paginated) mode, since there's no complete row set in the browser to
   * derive from otherwise. In client `rows` mode this is optional: omitted,
   * the dialog derives the same aggregate from the full `rows` array itself.
   * A saved chart's `query.filters` travel with it, so a dashboard widget
   * built from `SavedChartConfig` re-runs the same filtered query against the
   * full dataset rather than whatever page the grid last showed.
   */
  dataSource?: AggregateDataSource
  destinations?: SaveDestination[]
  onSaveChart?: (config: SavedChartConfig, destinationId?: string) => void
}
